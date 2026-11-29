// Demo data: an author, a published, signed book with 3 chapters, and a reader. Run: npm run db:seed
import { readFile } from 'node:fs/promises';
import { createHash, createPrivateKey, randomBytes, scrypt, sign } from 'node:crypto';
import { promisify } from 'node:util';
import pg from 'pg';

for (const f of ['.env.local', '.env']) {
  try {
    for (const line of (await readFile(f, 'utf8')).split(/\r?\n/)) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
    }
  } catch {}
}
const hashPw = async (pw) => {
  const salt = randomBytes(16);
  const k = await promisify(scrypt)(pw, salt, 64);
  return `scrypt$${salt.toString('base64')}$${k.toString('base64')}`;
};
const sha = (s) => createHash('sha256').update(s, 'utf8').digest('hex');
const priv = createPrivateKey(Buffer.from(process.env.PUBLICATION_SIGNING_PRIVATE_KEY, 'base64').toString());
const sig = (h) => sign(null, Buffer.from(h, 'hex'), priv).toString('base64');

const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
await c.connect();
// Staff demo accounts (idempotent, runs even when the rest of the seed is already applied).
await c.query(`insert into users (email, password_hash, full_name, role) values ('editor@arggbd.com', $1, 'Demo Editor', 'editor') on conflict (email) do nothing`, [await hashPw('editor123')]);
await c.query(
  `insert into users (email, password_hash, full_name, role, publisher_id)
   select 'publisher@arggbd.com', $1, 'Demo Publisher', 'publisher', id from publishers where slug = 'argg-publications' on conflict (email) do nothing`,
  [await hashPw('publisher123')],
);
if ((await c.query(`select 1 from users where email = 'author@arggbd.com'`)).rowCount) {
  console.log('seed already applied (staff accounts ensured: editor@arggbd.com/editor123, publisher@arggbd.com/publisher123)');
  await c.end();
  process.exit(0);
}
const author = (await c.query(`insert into users (email, password_hash, full_name, role) values ('author@arggbd.com', $1, 'Demo Author', 'author') returning id`, [await hashPw('author123')])).rows[0];
await c.query(`insert into users (email, password_hash, full_name) values ('reader@arggbd.com', $1, 'Demo Reader')`, [await hashPw('reader123')]);
await c.query(`insert into users (email, password_hash, full_name, role) values ('admin@arggbd.com', $1, 'ARGG Admin', 'admin')`, [await hashPw('admin123')]);
const a = (await c.query(
  `insert into authors (user_id, slug, pen_name, full_name, bio, biography_long, nationality, location, genres, awards, verified)
   values ($1, 'rahim-uddin', 'রহিম উদ্দিন', 'Rahim Uddin', 'Novelist and essayist from Dhaka.', 'Rahim Uddin writes about rivers, villages and the people of Bangladesh.', 'Bangladeshi', 'Dhaka', '{Novel,Essay}', '[{"title":"ARGG Literary Prize","year":"2025"}]', true) returning id`,
  [author.id],
)).rows[0];

const lorem = (n) => Array.from({ length: n }, (_, i) => `এই অনুচ্ছেদ ${i + 1}। Paragraph ${i + 1}: The river ran quietly past the village as evening fell, carrying stories older than anyone could remember.`).join('\n\n');
const chapters = [
  { title: 'অধ্যায় ১: নদীর ধারে', pages: [lorem(6), lorem(6), lorem(5)] },
  { title: 'অধ্যায় ২: গ্রামের মানুষ', pages: [lorem(6), lorem(6)] },
  { title: 'অধ্যায় ৩: ফেরা', pages: [lorem(6), lorem(4)] },
];
const book = (await c.query(
  `insert into books (author_id, slug, title, subtitle, description, price_minor, preview_pages, page_count, status, published_at)
   values ($1, 'nodir-dhare', 'নদীর ধারে', 'A novel', 'A story of a river village in Bangladesh. Demo book for ARGG Publications.', 25000, 2, $2, 'published', now()) returning id`,
  [a.id, chapters.reduce((s, ch) => s + ch.pages.length, 0)],
)).rows[0];
const hashes = [];
for (const [i, ch] of chapters.entries()) {
  const h = sha(JSON.stringify({ title: ch.title, pages: ch.pages }));
  hashes.push(h);
  await c.query('insert into chapters (book_id, position, title, pages, content_hash, signature) values ($1,$2,$3,$4,$5,$6)', [book.id, i + 1, ch.title, JSON.stringify(ch.pages), h, sig(h)]);
}
const bh = sha(`${book.id}:${hashes.join(':')}`);
await c.query("update books set content_hash = $2, signature = $3, signed_at = now(), publisher_id = (select id from publishers where slug = 'argg-publications') where id = $1", [book.id, bh, sig(bh)]);
console.log('seeded: author@arggbd.com/author123, reader@arggbd.com/reader123, admin@arggbd.com/admin123, editor@arggbd.com/editor123, publisher@arggbd.com/publisher123');
await c.end();

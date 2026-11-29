// End-to-end smoke test for ARGG Publications web API + reader + commerce.
// Run with server started via: npx next dev -p 3010
import { readFile } from 'node:fs/promises';
import pg from 'pg';

for (const line of (await readFile('.env.local', 'utf8')).split(/\r?\n/)) { const m = line.match(/^([A-Z0-9_]+)=(.*)$/); if (m) process.env[m[1]] ??= m[2]; }
const B = 'http://localhost:3010';
let fail = 0;
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fail++; };
const j = async (url, init) => { const r = await fetch(B + url, init); return { s: r.status, b: await r.json().catch(() => ({})) }; };

ok((await fetch(B)).status === 200, 'home page 200');
const booksRes = await j('/api/books');
const list = Array.isArray(booksRes.b) ? booksRes.b : (booksRes.b.books || []);
ok(booksRes.s === 200 && list.length > 0, `catalogue lists books (${list.length})`);
const slug = (list.find((b) => b.slug === 'nodir-dhare') ?? list[0]).slug;
const detail = await j(`/api/books/${slug}`);
ok(detail.s === 200 && detail.b.toc.length === 3, 'book detail + 3 chapter TOC');
const id = detail.b.book.id;

// auth + reader session
const email = `e2e${Date.now()}@test.local`;
const su = await fetch(B + '/api/auth/signup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password: 'secret123' }) });
const cookie = su.headers.get('set-cookie')?.split(';')[0];
const H = { 'content-type': 'application/json', cookie };
ok((await (await fetch(B + '/api/auth/me', { headers: H })).json()).user?.email === email, 'signup + me');

const sess = await j(`/api/reader/${id}/session`, { method: 'POST', headers: H });
ok(sess.s === 200 && sess.b.access?.ok === false, 'anon blocked on paid book session');
const tok = sess.b.token;
const page0 = await fetch(B + `/api/reader/${id}/page/0`, { headers: tok ? { 'x-reader-token': tok } : {} });
ok(page0.status === 200, 'preview page 0 allowed');
const page3 = await fetch(B + `/api/reader/${id}/page/3`, { headers: tok ? { 'x-reader-token': tok } : {} });
ok(page3.status === 402, 'anon blocked on paid page 3 (402)');

// cart + purchase
await fetch(B + '/api/cart', { method: 'POST', headers: H, body: JSON.stringify({ book_id: id }) });
const cart = await j('/api/cart', { headers: H });
ok(cart.s === 200 && cart.b.total_minor === detail.b.book.price_minor, `cart total ${cart.b.total_minor} BDT`);

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const uid = (await db.query('select id from users where email=$1', [email])).rows[0].id;
await db.query('insert into purchases (user_id, book_id) values ($1, $2)', [uid, id]);
await db.query('delete from cart_items where user_id = $1', [uid]);

const sess2 = await j(`/api/reader/${id}/session`, { method: 'POST', headers: H });
const tok2 = sess2.b.token;
ok(sess2.b.access?.ok === true, 'reader session issued for buyer');
const page3Buy = await fetch(B + `/api/reader/${id}/page/3`, { headers: { 'x-reader-token': tok2 } });
ok(page3Buy.status === 200, 'buyer reads paid page 3');

const badTok = await fetch(B + `/api/reader/${id}/page/3`, { headers: { 'x-reader-token': 'bad' } });
ok(badTok.status === 401, 'missing/bad reader token rejected');

await db.query('delete from purchases where user_id=$1', [uid]);
await db.query('delete from users where id=$1', [uid]);
await db.end();

console.log(fail ? `\n${fail} FAILED` : '\nALL PASSED');
process.exit(fail ? 1 : 0);

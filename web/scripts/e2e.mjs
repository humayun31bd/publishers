// End-to-end smoke test against a running server. Usage: node scripts/e2e.mjs [baseUrl]
const B = process.argv[2] || 'http://localhost:3010';
let fail = 0;
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fail++; };
const j = async (path, { token, ...o } = {}) => {
  const r = await fetch(B + path, { ...o, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...(o.headers || {}) } });
  let body = null;
  try { body = await r.json(); } catch {}
  return { s: r.status, b: body };
};

const home = await fetch(B + '/');
ok(home.status === 200, 'home page 200');
const books = await j('/api/books');
ok(books.s === 200 && books.b.books.length > 0, `catalogue lists books (${books.b?.books?.length})`);
const slug = (books.b.books.find((b) => b.slug === 'nodir-dhare') ?? books.b.books[0]).slug;
const detail = await j(`/api/books/${slug}`);
ok(detail.s === 200 && detail.b.toc.length === 3, 'book detail + 3 chapter TOC');
const id = detail.b.book.id;
ok(!JSON.stringify(detail.b).includes('river ran quietly'), 'book detail leaks no page text');

ok((await j(`/api/reader/${id}/page/0`)).s === 200, 'anon can read preview page 0');
ok((await j(`/api/reader/${id}/page/3`)).s === 402, 'anon blocked on paid page 3 (402)');

const email = `e2e${Date.now()}@test.local`;
const su = await j('/api/auth/signup', { method: 'POST', body: JSON.stringify({ email, password: 'secret123', full_name: 'E2E' }) });
ok(su.s === 201 && su.b.token, 'signup returns token');
const T = su.b.token;
ok((await j('/api/auth/me', { token: T })).b.user?.email === email, 'me returns user via Bearer');
ok((await j('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password: 'wrong' }) })).s === 401, 'wrong password rejected');

const sess = await j(`/api/reader/${id}/session`, { method: 'POST', token: T });
ok(sess.b.access.ok === false && sess.b.token, 'reader session issued, not entitled');
ok((await j(`/api/reader/${id}/page/3`, { token: T, headers: { 'x-reader-token': sess.b.token } })).s === 402, 'logged-in non-buyer blocked (402)');

ok((await j('/api/cart', { method: 'POST', token: T, body: JSON.stringify({ book_id: id }) })).s === 200, 'add to cart');
const cart = await j('/api/cart', { token: T });
ok(cart.b.items.length === 1 && cart.b.total_minor === 25000, 'cart total 250 BDT');

// Simulate a paid order (bypasses gateway): create order via checkout then fulfil directly in DB.
const pg = (await import('pg')).default;
const { readFile } = await import('node:fs/promises');
for (const line of (await readFile('.env.local', 'utf8')).split(/\r?\n/)) { const m = line.match(/^([A-Z0-9_]+)=(.*)$/); if (m) process.env[m[1]] ??= m[2]; }
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const uid = (await db.query('select id from users where email = $1', [email])).rows[0].id;
const o = (await db.query(`insert into orders (user_id, tran_id, amount_minor) values ($1, $2, 25000) returning id`, [uid, 'E2E-' + Date.now()])).rows[0];
await db.query('insert into order_items (order_id, book_id, price_minor) values ($1,$2,25000)', [o.id, id]);
await db.query(`update orders set status='paid', paid_at=now() where id=$1`, [o.id]);
await db.query('insert into purchases (user_id, book_id, order_id) values ($1,$2,$3)', [uid, id, o.id]);

const sess2 = await j(`/api/reader/${id}/session`, { method: 'POST', token: T });
ok(sess2.b.access.ok === true, 'after purchase: entitled');
const p3 = await j(`/api/reader/${id}/page/3`, { token: T, headers: { 'x-reader-token': sess2.b.token } });
ok(p3.s === 200 && p3.b.text?.length > 50, `buyer reads paid page 3 (${p3.b?.chapterTitle})`);
ok((await j(`/api/reader/${id}/page/3`, { token: T })).s === 401, 'missing reader token rejected');
ok((await j('/api/library', { token: T })).b.books.length === 1, 'library shows purchased book');

const ch = detail.b.toc[0].id;
ok((await j(`/api/chapters/${ch}/comments`, { method: 'POST', token: T, body: JSON.stringify({ body: 'Great chapter!' }) })).s === 201, 'post chapter comment');
ok((await j(`/api/chapters/${ch}/comments`)).b.comments.some((c) => c.body === 'Great chapter!'), 'comment visible publicly');

const qr = await fetch(`${B}/api/qr/book/${id}`);
ok(qr.status === 200 && (await qr.text()).startsWith('<svg'), 'book QR svg');
ok((await fetch(`${B}/api/qr/chapter/${ch}?format=png`)).headers.get('content-type') === 'image/png', 'chapter QR png');
const qrr = await fetch(`${B}/q/c/${ch}`, { redirect: 'manual' });
ok([307, 308].includes(qrr.status) && qrr.headers.get('location').includes('/chapters/'), 'chapter QR resolves to chapter page');

const v = await j(`/api/verify/${id}`);
ok(v.s === 200 && v.b.valid === true, 'digital signature valid');

const login = await j('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'author@arggbd.com', password: 'author123' }) });
const AT = login.b.token;
const nb = await j('/api/author/books', { method: 'POST', token: AT, body: JSON.stringify({ title: 'E2E Book', price_bdt: 100 }) });
ok(nb.s === 201, 'author creates book');
const ms = await j(`/api/author/books/${nb.b.book.id}/manuscript`, { method: 'POST', token: AT, body: JSON.stringify({ chapters: [{ title: 'One', body: 'Hello world.\n\nSecond para.' }, { title: 'Two', body: 'More text.' }] }) });
ok(ms.s === 200 && ms.b.chapters.length === 2, 'manuscript import (2 chapters)');
const pub = await j(`/api/author/books/${nb.b.book.id}/publish`, { method: 'POST', token: AT });
ok(pub.s === 200 && pub.b.qr.chapters.length === 2, 'publish + sign + QR urls');
ok((await j(`/api/verify/${nb.b.book.id}`)).b.valid === true, 'new book signature valid');
ok((await j(`/api/author/books/${nb.b.book.id}/publish`, { method: 'POST', token: T })).s === 403, 'non-author cannot publish');

await db.query('delete from purchases where user_id = $1', [uid]);
await db.query('delete from orders where user_id = $1', [uid]);
await db.query('delete from users where email = $1', [email]);
await db.query(`delete from books where id = $1`, [nb.b.book.id]);
await db.end();
console.log(fail ? `\n${fail} FAILED` : '\nALL PASSED');
process.exit(fail ? 1 : 0);

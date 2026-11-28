// Validates payment + IPN + cookie auth paths with a local SSLCommerz mock. Run with server started via:
//   set SSLCZ_BASE_OVERRIDE=http://127.0.0.1:3999 & npx next dev -p 3010
import http from 'node:http';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import pg from 'pg';

for (const line of (await readFile('.env.local', 'utf8')).split(/\r?\n/)) { const m = line.match(/^([A-Z0-9_]+)=(.*)$/); if (m) process.env[m[1]] ??= m[2]; }
const B = 'http://localhost:3010';
let fail = 0;
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fail++; };
const md5 = (s) => createHash('md5').update(s).digest('hex');
const PASS = process.env.SSLCZ_STORE_PASSWORD || 'qwerty';

// mock gateway: validation returns whatever amount we stash per val_id
const vals = new Map();
const mock = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  res.setHeader('content-type', 'application/json');
  if (u.pathname.endsWith('/gwprocess/v4/api.php')) return res.end(JSON.stringify({ status: 'SUCCESS', GatewayPageURL: 'https://mock-gateway/pay' }));
  if (u.pathname.endsWith('validationserverAPI.php')) return res.end(JSON.stringify(vals.get(u.searchParams.get('val_id')) ?? { status: 'INVALID' }));
  res.statusCode = 404; res.end('{}');
}).listen(3999);

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const book = (await db.query(`select id, price_minor from books where slug = 'nodir-dhare'`)).rows[0];

// cookie-based auth (web path)
const email = `pay${Date.now()}@test.local`;
const su = await fetch(B + '/api/auth/signup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password: 'secret123' }) });
const cookie = su.headers.get('set-cookie')?.split(';')[0];
ok(cookie?.startsWith('argg_session=') && /HttpOnly/i.test(su.headers.get('set-cookie')), 'signup sets HttpOnly session cookie');
const H = { 'content-type': 'application/json', cookie };
ok((await (await fetch(B + '/api/auth/me', { headers: H })).json()).user?.email === email, 'cookie auth works');
ok((await fetch(B + '/api/auth/me', { headers: { cookie: cookie + 'x' } }).then((r) => r.json())).user === null, 'tampered cookie rejected');
ok((await fetch(B + '/dashboard', { redirect: 'manual' })).status === 307, 'dashboard redirects without session');

await fetch(B + '/api/cart', { method: 'POST', headers: H, body: JSON.stringify({ book_id: book.id }) });
const co = await fetch(B + '/api/checkout', { method: 'POST', headers: H });
const cj = await co.json();
ok(co.status === 200 && cj.redirect === 'https://mock-gateway/pay', 'checkout creates gateway session');
const order = (await db.query('select * from orders where id = $1', [cj.order_id])).rows[0];
ok(order.status === 'pending' && order.amount_minor === book.price_minor, 'pending order with DB price');

const ipn = (f) => fetch(B + '/api/payments/sslcommerz/ipn', { method: 'POST', body: new URLSearchParams(f) });
const signed = (f) => {
  const keys = Object.keys(f);
  const data = { ...f, store_passwd: md5(PASS) };
  const str = Object.keys(data).sort().map((k) => `${k}=${data[k]}`).join('&');
  return { ...f, verify_key: keys.join(','), verify_sign: md5(str) };
};

ok((await ipn({ tran_id: order.tran_id, val_id: 'v0', status: 'VALID' })).status === 400, 'unsigned IPN rejected');

// amount mismatch -> must NOT grant
vals.set('vbad', { status: 'VALID', tran_id: order.tran_id, amount: '1.00', currency: 'BDT' });
await ipn(signed({ tran_id: order.tran_id, val_id: 'vbad', status: 'VALID', amount: '1.00' }));
ok((await db.query('select status from orders where id=$1', [order.id])).rows[0].status === 'failed', 'amount mismatch marks order failed');
ok(!(await db.query('select 1 from purchases where order_id=$1', [order.id])).rowCount, 'no entitlement on mismatch');

// fresh order, correct amount
await fetch(B + '/api/cart', { method: 'POST', headers: H, body: JSON.stringify({ book_id: book.id }) });
const o2 = (await db.query('select * from orders where id = $1', [(await (await fetch(B + '/api/checkout', { method: 'POST', headers: H })).json()).order_id])).rows[0];
vals.set('vgood', { status: 'VALID', tran_id: o2.tran_id, amount: (book.price_minor / 100).toFixed(2), currency: 'BDT' });
const r1 = await ipn(signed({ tran_id: o2.tran_id, val_id: 'vgood', status: 'VALID' }));
ok(r1.status === 200 && (await r1.json()).ok, 'valid IPN accepted');
ok((await db.query('select status from orders where id=$1', [o2.id])).rows[0].status === 'paid', 'order paid');
ok((await db.query('select 1 from purchases where order_id=$1', [o2.id])).rowCount === 1, 'entitlement granted');
ok(!(await db.query('select 1 from cart_items c join users u on u.id=c.user_id where u.email=$1', [email])).rowCount, 'cart cleared');
await ipn(signed({ tran_id: o2.tran_id, val_id: 'vgood', status: 'VALID' }));
ok((await db.query('select count(*)::int n from purchases p join users u on u.id=p.user_id where u.email=$1', [email])).rows[0].n === 1, 'duplicate IPN idempotent');

// browser return route redirects
const ret = await fetch(B + '/api/payments/sslcommerz/return?status=success', { method: 'POST', body: new URLSearchParams({ tran_id: o2.tran_id, val_id: 'vgood' }), redirect: 'manual' });
ok(ret.status === 303 && ret.headers.get('location').includes('/library?paid=1'), 'return redirects to library');
ok((await fetch(B + '/api/cart', { method: 'POST', headers: H, body: JSON.stringify({ book_id: book.id }) })).status === 409, 'cannot re-add owned book');

// security edges
ok((await fetch(B + '/files/../../.env.local')).status === 404, 'path traversal on /files blocked');
ok((await fetch(`${B}/api/reader/not-a-uuid/page/0`)).status === 400, 'bad uuid rejected');
ok((await fetch(`${B}/api/books/x' or 1=1--`)).status === 404, 'sql-ish slug safe');

const uid = (await db.query('select id from users where email=$1', [email])).rows[0].id;
await db.query('delete from purchases where user_id=$1', [uid]);
await db.query('delete from orders where user_id=$1', [uid]);
await db.query('delete from users where id=$1', [uid]);
await db.end();
mock.close();
console.log(fail ? `\n${fail} FAILED` : '\nALL PASSED');
process.exit(fail ? 1 : 0);

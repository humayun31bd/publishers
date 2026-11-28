// Live SSLCommerz SANDBOX test: verifies real session creation through our checkout.
// The bank/OTP step needs a browser: open the printed URL, pay with a sandbox card, OTP 111111.
// IPN delivery additionally needs a public URL (VPS or tunnel) as NEXT_PUBLIC_SITE_URL.
import { readFile } from 'node:fs/promises';
import pg from 'pg';

for (const line of (await readFile('.env.local', 'utf8')).split(/\r?\n/)) { const m = line.match(/^([A-Z0-9_]+)=(.*)$/); if (m) process.env[m[1]] ??= m[2]; }
const B = 'http://localhost:3010';
let fail = 0;
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fail++; };

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const book = (await db.query(`select id from books where slug='nodir-dhare'`)).rows[0];
const email = `live${Date.now()}@test.local`;
const su = await fetch(B + '/api/auth/signup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password: 'secret123' }) });
const H = { 'content-type': 'application/json', cookie: su.headers.get('set-cookie').split(';')[0] };
await fetch(B + '/api/cart', { method: 'POST', headers: H, body: JSON.stringify({ book_id: book.id }) });
const cj = await (await fetch(B + '/api/checkout', { method: 'POST', headers: H })).json();
ok(cj.redirect?.startsWith('https://sandbox.sslcommerz.com/'), 'real sandbox session created: ' + cj.redirect);
const order = (await db.query('select * from orders where id=$1', [cj.order_id])).rows[0];
const sess = cj.redirect.split('/').pop().replace(/^testcde/, '').toUpperCase();

// Simulate the customer paying: ask sandbox bank simulator for success; it returns an auto-submit form to success_url with val_id.
const sim = await fetch(`https://sandbox.sslcommerz.com/gwprocess/v4/bankgw/indexhtmlOTP.php?mamount=${(order.amount_minor / 100).toFixed(2)}&Q=REDIRECT&SESSIONKEY=${sess}&tran_type=success&cardname=visacard`);
const html = await sim.text();
const fields = Object.fromEntries([...html.matchAll(/name=["']?([\w]+)["']?\s+(?:type=["']?hidden["']?\s+)?value=["']([^"']*)["']/gi)].map((m) => [m[1], m[2]]));
console.log('sim fields:', Object.keys(fields).join(','), 'sess=', sess);
if (fields.val_id) {
  const ret = await fetch(B + '/api/payments/sslcommerz/return?status=success', { method: 'POST', body: new URLSearchParams(fields), redirect: 'manual' });
  ok(ret.status === 303, 'return handled: ' + ret.headers.get('location'));
  const st = (await db.query('select status from orders where id=$1', [order.id])).rows[0].status;
  ok(st === 'paid', 'order paid via real sandbox validation (status=' + st + ')');
} else console.log('INFO bank/OTP step requires a browser; open the URL above to complete manually');

const uid = (await db.query('select id from users where email=$1', [email])).rows[0].id;
for (const t of ['purchases', 'orders', 'cart_items']) await db.query(`delete from ${t} where user_id=$1`, [uid]);
await db.query('delete from users where id=$1', [uid]);
await db.end();
process.exit(fail ? 1 : 0);

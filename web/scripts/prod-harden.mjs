// Production hardening: set strong admin password, disable demo accounts, remove demo book. Runs ON the VPS.
// Usage (as site user, env loaded): node scripts/prod-harden.mjs <newAdminPassword>
import pg from 'pg';
import { scrypt as _s, randomBytes } from 'node:crypto';
import { promisify } from 'node:util';
const scrypt = promisify(_s);
const pw = process.argv[2];
if (!pw || pw.length < 12) throw new Error('need strong password');
const salt = randomBytes(16);
const hash = `scrypt$${salt.toString('base64')}$${(await scrypt(pw, salt, 64)).toString('base64')}`;
const c = new pg.Client(process.env.DATABASE_URL);
await c.connect();
await c.query(`update users set password_hash = $1, active = true where email = 'admin@arggbd.com'`, [hash]);
const r = await c.query(`update users set active = false where email in ('author@arggbd.com','reader@arggbd.com','editor@arggbd.com','publisher@arggbd.com') returning email`);
const d = await c.query(`delete from books where slug = 'nodir-dhare' and not exists (select 1 from orders o where o.book_id = books.id) returning title`).catch((e) => ({ rows: [], err: e.message }));
console.log('admin password set; disabled:', r.rows.map((x) => x.email).join(', '), '| demo book removed:', d.rows.length, d.err || '');
await c.end();

// Imports PDFs from ../books via the admin API as free, published books.
// usage: node scripts/import-books.mjs Chapter_26.pdf Chapter_21.pdf ...
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const B = process.env.BASE || 'http://localhost:3010';
const login = await fetch(B + '/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'admin@arggbd.com', password: process.env.ADMIN_PASSWORD || 'admin123' }) });
if (!login.ok) throw new Error('admin login failed ' + login.status);
const cookie = login.headers.get('set-cookie').split(';')[0];
const existing = (await (await fetch(B + '/api/admin/books', { headers: { cookie } })).json()).books.map((b) => b.title);

for (const name of process.argv.slice(2)) {
  const title = name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  if (existing.includes(title)) { console.log('skip (exists):', title); continue; }
  const fd = new FormData();
  fd.append('file', new Blob([await readFile(path.resolve('../books', name))], { type: 'application/pdf' }), name);
  fd.append('title', title);
  fd.append('price_bdt', '0');
  fd.append('publish', '1');
  const r = await fetch(B + '/api/admin/books', { method: 'POST', headers: { cookie }, body: fd });
  const j = await r.json();
  console.log(r.status, title, r.ok ? `${j.chapters.length} chapters, ${j.page_count} pages -> /books/${j.book.slug}` : j.error);
}

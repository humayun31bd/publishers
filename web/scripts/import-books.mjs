// Imports manuscripts from ../books via the admin API as free, published books.
// usage: node scripts/import-books.mjs "Chapter_26.pdf" "Chapter_21.pdf" ...
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const B = process.env.BASE || 'http://localhost:3010';
const login = await fetch(B + '/api/admin/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: process.env.ADMIN_EMAIL || 'admin@arggbd.com', password: process.env.ADMIN_PASSWORD || 'admin123' }) });
if (!login.ok) throw new Error('admin login failed ' + login.status);
const cookie = login.headers.get('set-cookie').split(';')[0];
const H = { cookie, 'content-type': 'application/json' };
const get = async (u) => (await fetch(B + u, { headers: H })).json();

const existing = new Set((await get('/api/admin/books?limit=100')).books.map((b) => b.title));
const authors = (await get('/api/admin/authors')).authors;
let authorId = authors.find((a) => a.pen_name === 'ARGG Publications')?.id;
if (!authorId) authorId = (await (await fetch(B + '/api/admin/authors', { method: 'POST', headers: H, body: JSON.stringify({ pen_name: 'ARGG Publications', verified: true }) })).json()).author.id;
const publisherId = (await get('/api/admin/publishers')).publishers.find((p) => p.slug === 'argg-publications')?.id ?? null;

for (const name of process.argv.slice(2)) {
  const title = name.replace(/\.[^.]+$/, '').replace(/_/g, ' ').trim();
  if (existing.has(title)) { console.log('skip (exists):', title); continue; }
  const c = await fetch(B + '/api/admin/books', { method: 'POST', headers: H, body: JSON.stringify({ title, author_id: authorId, publisher_id: publisherId, price_bdt: 0, language: 'en' }) });
  const { book, error } = await c.json();
  if (!c.ok) { console.log('FAIL create', title, error); continue; }
  const fd = new FormData();
  fd.append('file', new Blob([await readFile(path.resolve('../books', name))]), name);
  const imp = await fetch(`${B}/api/admin/books/${book.id}/publish`, { method: 'POST', headers: { cookie }, body: fd });
  const ij = await imp.json();
  if (!imp.ok) { console.log('FAIL import', title, ij.error); continue; }
  const pub = await fetch(`${B}/api/admin/books/${book.id}/publish`, { method: 'POST', headers: H, body: JSON.stringify({ action: 'publish' }) });
  console.log(pub.status, title, `${ij.chapters.length} chapters, ${ij.page_count} pages -> /books/${book.slug}`);
}

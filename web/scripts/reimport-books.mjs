// Re-imports manuscripts from ../books: replaces content of existing books (matched by title) or creates new ones,
// then signs + publishes them as free books.
// usage: node scripts/reimport-books.mjs "Chapter_26.pdf" ...
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const B = process.env.BASE || 'http://localhost:3010';
const login = await fetch(B + '/api/admin/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: process.env.ADMIN_EMAIL || 'admin@arggbd.com', password: process.env.ADMIN_PASSWORD || 'admin123' }) });
if (!login.ok) throw new Error('admin login failed ' + login.status);
const cookie = login.headers.get('set-cookie').split(';')[0];
const H = { cookie, 'content-type': 'application/json' };
const get = async (u) => (await fetch(B + u, { headers: H })).json();
const norm = (s) => s.toLowerCase().replace(/[_\-\s]+/g, ' ').trim();

const books = (await get('/api/admin/books?limit=100')).books;
const authors = (await get('/api/admin/authors')).authors;
let authorId = authors.find((a) => a.pen_name === 'ARGG Publications')?.id;
if (!authorId) authorId = (await (await fetch(B + '/api/admin/authors', { method: 'POST', headers: H, body: JSON.stringify({ pen_name: 'ARGG Publications', verified: true }) })).json()).author.id;
const publisherId = (await get('/api/admin/publishers')).publishers.find((p) => p.slug === 'argg-publications')?.id ?? null;

for (const file of process.argv.slice(2)) {
  const title = file.replace(/\.[^.]+$/, '').replace(/_/g, ' ').trim();
  let book = books.find((b) => norm(b.title) === norm(title));
  if (!book) {
    const c = await fetch(B + '/api/admin/books', { method: 'POST', headers: H, body: JSON.stringify({ title, author_id: authorId, publisher_id: publisherId, price_bdt: 0, language: 'en' }) });
    const j = await c.json();
    if (!c.ok) { console.log('FAIL create', title, j.error); continue; }
    book = j.book;
  } else {
    await fetch(`${B}/api/admin/books/${book.id}`, { method: 'PATCH', headers: H, body: JSON.stringify({ price_bdt: 0, publisher_id: publisherId }) });
  }
  const fd = new FormData();
  fd.append('file', new Blob([await readFile(path.resolve('../books', file))]), file);
  const imp = await fetch(`${B}/api/admin/books/${book.id}/publish`, { method: 'POST', headers: { cookie }, body: fd });
  const ij = await imp.json();
  if (!imp.ok) { console.log('FAIL import', title, ij.error); continue; }
  const pub = await fetch(`${B}/api/admin/books/${book.id}/publish`, { method: 'POST', headers: H, body: JSON.stringify({ action: 'publish' }) });
  console.log(pub.ok ? 'OK  ' : 'FAIL', book.title, `| ${ij.chapters.length} chapters, ${ij.page_count} pages | /books/${book.slug}`);
  for (const c of ij.chapters) console.log('      -', c.title, `(${c.pages}p)`);
}

// Re-import garbled PDF books from their DOCX sources (clean Unicode), then re-publish.
import { readFile } from 'node:fs/promises';
const B = process.env.BASE || 'http://localhost:3010';
const SRC = 'E:/aiprojects/ARGGPlatform/publication/books/booksource/';
const map = {
  'ARGG Independent Unity Council in the Context of Present-Day Bangladesh': 'ARGG Independent Unity Council in the Context of Present-Day Bangladesh.docx',
  'Chapter 21': 'Chapter_21.docx',
  'Chapter 23': 'Publisher_Chapters_23.docx',
  'Chapter 24': 'Chapter-24.docx',
  'Chapter 26': 'Chapter_26_Publisher_Mallik-1.docx',
};
const lr = await fetch(B + '/api/admin/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'admin@arggbd.com', password: process.env.ADMIN_PASS || 'admin123' }) });
const cookie = lr.headers.get('set-cookie').split(';')[0];
const call = async (m, u, body, raw) => {
  const r = await fetch(B + u, { method: m, headers: { cookie, ...(!raw && body && { 'content-type': 'application/json' }) }, body: raw ? body : body && JSON.stringify(body) });
  return { s: r.status, j: await r.json().catch(() => ({})) };
};
const books = (await call('GET', '/api/admin/books?limit=100')).j.books;
for (const [title, file] of Object.entries(map)) {
  const b = books.find((x) => x.title === title);
  if (!b) { console.log('missing', title); continue; }
  await call('POST', `/api/admin/books/${b.id}/publish`, { action: 'unpublish' });
  const fd = new FormData();
  fd.append('file', new Blob([await readFile(SRC + file)]), file);
  const imp = await call('POST', `/api/admin/books/${b.id}/publish`, fd, true);
  await call('POST', `/api/admin/books/${b.id}/publish`, { action: 'review' });
  const pb = await call('POST', `/api/admin/books/${b.id}/publish`, { action: 'publish' });
  console.log(title, 'import', imp.s, imp.j.chapters?.length ?? imp.j.error, 'chapters | publish', pb.s, pb.j.status || pb.j.error);
}

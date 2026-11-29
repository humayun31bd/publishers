// One-off: upload PDFs in ../books as draft books by Abdur Rahim. Needs dev server on :3010.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
const B = process.env.BASE || 'http://localhost:3010';
const DIR = 'E:/aiprojects/ARGGPlatform/publication/books';
const files = [
  ['Helpless Individual To Distinct Unity of the Collective Strength.pdf', 'Helpless Individual To Distinct Unity of the Collective Strength'],
  ['ARGG Independent Unity Council in the Context of Present-Day Bangladesh.pdf', 'ARGG Independent Unity Council in the Context of Present-Day Bangladesh'],
  ['Chapter_21.pdf', 'Chapter 21'],
  ['Chapters_23.pdf', 'Chapter 23'],
  ['Chapter-24.pdf', 'Chapter 24'],
  ['Chapter_26.pdf', 'Chapter 26'],
];
const lr = await fetch(B + '/api/admin/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'admin@arggbd.com', password: process.env.ADMIN_PASS || 'admin123' }) });
const cookie = lr.headers.get('set-cookie').split(';')[0];
const call = async (m, u, body, raw) => {
  const r = await fetch(B + u, { method: m, headers: { cookie, ...(!raw && body && { 'content-type': 'application/json' }) }, body: raw ? body : body && JSON.stringify(body) });
  return { s: r.status, j: await r.json().catch(() => ({})) };
};
const authors = (await call('GET', '/api/admin/authors?q=Abdur%20Rahim')).j.authors || [];
let aid = authors.find((a) => /abdur rahim/i.test(a.pen_name))?.id;
if (!aid) aid = (await call('POST', '/api/admin/authors', { pen_name: 'Abdur Rahim', verified: true })).j.author.id;
const pubs = (await call('GET', '/api/admin/publishers')).j.publishers;
const pid = pubs.find((p) => p.slug === 'argg-publications').id;
for (const [file, title] of files) {
  const bc = await call('POST', '/api/admin/books', { title, author_id: aid, publisher_id: pid, price_bdt: 0 });
  if (bc.s !== 201) { console.log('FAIL create', title, bc.s, bc.j); continue; }
  const fd = new FormData();
  fd.append('file', new Blob([await readFile(path.join(DIR, file))], { type: 'application/pdf' }), file);
  const imp = await call('POST', `/api/admin/books/${bc.j.book.id}/publish`, fd, true);
  console.log(imp.s === 200 ? 'OK  ' : 'FAIL', title, imp.s, imp.j.chapters ? `${imp.j.chapters.length} chapters, ${imp.j.chapters.reduce((s, c) => s + (c.pages?.length ?? c.page_count ?? 0), 0)} pages` : JSON.stringify(imp.j).slice(0, 200));
  if (imp.s !== 200) continue;
  const id = bc.j.book.id;
  await call('POST', `/api/admin/books/${id}/publish`, { action: 'review' });
  const pb = await call('POST', `/api/admin/books/${id}/publish`, { action: 'publish' });
  console.log('     publish:', pb.s, pb.j.status || pb.j.error || '', `/books/${bc.j.book.slug}`);
}

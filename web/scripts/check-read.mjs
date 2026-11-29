const B = 'http://localhost:3010';
const r = await (await fetch(B + '/api/books?limit=50')).json();
for (const b of r.books || r) {
  const s = [];
  for (const p of [0, b.page_count - 1]) s.push((await fetch(`${B}/api/reader/${b.id}/page/${p}`)).status);
  console.log(b.title, b.page_count, s.join(','));
}

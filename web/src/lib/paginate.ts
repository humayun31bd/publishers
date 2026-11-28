/** Splits manuscript text into reader pages at paragraph boundaries. */
export function paginate(text: string, charsPerPage = 1800): string[] {
  const paras = text.replace(/\r\n/g, '\n').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const pages: string[] = [];
  let cur = '';
  for (const p of paras) {
    if (p.length > charsPerPage) {
      if (cur) { pages.push(cur); cur = ''; }
      for (let i = 0; i < p.length; i += charsPerPage) pages.push(p.slice(i, i + charsPerPage));
      continue;
    }
    if ((cur + '\n\n' + p).length > charsPerPage && cur) { pages.push(cur); cur = p; }
    else cur = cur ? cur + '\n\n' + p : p;
  }
  if (cur) pages.push(cur);
  return pages.length ? pages : [''];
}

/** Splits a manuscript into chapters on headings like "Chapter 1", "অধ্যায় ১" or "# Title". */
export function splitChapters(text: string): { title: string; body: string }[] {
  const re = /^(?:#{1,2}\s+.+|(?:chapter|অধ্যায়|পরিচ্ছেদ)\s*[\d০-৯]+.*)$/gimu;
  const marks = [...text.matchAll(re)];
  if (!marks.length) return [{ title: 'Chapter 1', body: text }];
  return marks.map((m, i) => ({
    title: m[0].replace(/^#+\s*/, '').trim(),
    body: text.slice(m.index! + m[0].length, i + 1 < marks.length ? marks[i + 1].index : undefined).trim(),
  }));
}

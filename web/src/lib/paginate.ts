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

/**
 * Repairs Bangla text extracted from PDFs, where renderers often split a conjunct or a vowel sign from its
 * consonant with a stray space (e.g. "সার্ বভ ৌমত্ব" → "সার্বভৌমত্ব", "ক োন ো" → "কোনো").
 */
export function normalizeBangla(text: string): string {
  return text
    .normalize('NFC')
    // space(s) before a dependent vowel sign / candrabindu / anusvara / visarga / hasanta / nukta / au length mark
    .replace(/[ \t\u00A0]+(?=[\u0981-\u0983\u09BC\u09BE-\u09CD\u09D7])/g, '')
    // space(s) after a hasanta (virama) that should join the next consonant
    .replace(/\u09CD[ \t\u00A0]+(?=[\u0995-\u09B9\u09DC-\u09DF])/g, '\u09CD')
    // stray space right after candrabindu inside a word ("তাঁ র" → "তাঁর") when followed by a consonant and no sentence break
    .replace(/(?<=[\u0995-\u09B9][\u09BE-\u09CC]?\u0981)[ \t]+(?=[\u0995-\u09B9](?:[\u09BE-\u09CC\u09CD]|[ \t,।]))/g, '')
    // normalized unicode normalization (NFC)
    .normalize('NFC')
    // e-kar written before a split consonant: "ে া" pieces → "ো" handled by NFC once joined
    .normalize('NFC')
    .replace(/[ \t]{2,}/g, ' ');
}

const NUM = '[\\d০-৯]+';
const HEAD = new RegExp(`^(?:#{1,2}\\s+.+|(?:chapter|অধ্যায়|পরিচ্ছেদ)\\s*(${NUM})(?:\\s*[:|।.\\-–—]?\\s*.*)?)$`, 'i');

/**
 * Splits a manuscript into chapters on headings like "Chapter 1", "অধ্যায় ১: শিরোনাম" or "# Title".
 * - A heading is a short line (< 150 chars) that does not read like a sentence.
 * - Repeats of the same chapter number (PDF running headers on every page) are merged into one chapter.
 * - A bare "অধ্যায় ২৪" followed by a short line uses that line as the chapter title.
 */
export function splitChapters(text: string): { title: string; body: string }[] {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  type Ch = { title: string; num: string | null; body: string[] };
  const out: Ch[] = [];
  let pre: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const line = raw.trim();
    const m = line.length < 150 && !/[।?!]\s*$/.test(line) ? line.match(HEAD) : null;
    if (!m) { (out.at(-1)?.body ?? pre).push(raw); continue; }
    const num = m[1] ?? null;
    const last = out.at(-1);
    if (num && last?.num === num) continue; // running header repeat → drop the line, keep same chapter
    let title = line.replace(/^#+\s*/, '').replace(/\s*\|\s*/, ': ');
    if (num && /^(?:chapter|অধ্যায়|পরিচ্ছেদ)\s*[\d০-৯]+$/i.test(title)) {
      // bare number heading: borrow the next non-empty short line as subtitle
      let j = i + 1;
      while (j < lines.length && !lines[j].trim()) j++;
      const next = lines[j]?.trim();
      if (next && next.length < 120 && !/[।?!.,;:]\s*$/.test(next) && /^\S+(\s+\S+){1,}/.test(next) && !HEAD.test(next)) { title = `${title}: ${next}`; i = j; }
    }
    out.push({ title, num, body: [] });
  }
  if (!out.length) return [{ title: 'Chapter 1', body: text.trim() }];
  if (pre.join('').trim()) out[0].body.unshift(...pre);
  return out.map((c) => ({ title: c.title.slice(0, 200), body: c.body.join('\n').replace(/\n{3,}/g, '\n\n').trim() }));
}

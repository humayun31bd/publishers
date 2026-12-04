// Publish "জন আকাঙ্ক্ষার বাংলাদেশ বিনির্মাণের রূপরেখা" (Vision 2035) chapter-wise from one DOCX per chapter.
// Free book: anyone can read; every chapter gets its own stable QR (/q/c/{chapterId}) that opens the reader at that chapter.
// Re-running updates chapter text in place (chapter ids and printed QR codes stay the same).
//
//   BASE=https://publisher.arggbd.com ADMIN_EMAIL=... ADMIN_PASS=... node scripts/publish-vision2035.mjs
//   DRY=1 node scripts/publish-vision2035.mjs     (only parse + list chapters)
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import mammoth from 'mammoth';
import JSZip from 'jszip';

const B = (process.env.BASE || 'http://localhost:3010').replace(/\/$/, '');
const SRC = process.env.SRC || 'E:/aiprojects/ARGGPlatform/Docs/Book';
const TITLE = 'জন আকাঙ্ক্ষার বাংলাদেশ বিনির্মাণের রূপরেখা';
const SUBTITLE = 'স্বতন্ত্রের রাষ্ট্রচিন্তা ও কর্মপরিকল্পনা | ভিশন ২০৩৫';
const BN = '০১২৩৪৫৬৭৮৯';
const toEn = (s) => s.replace(/[০-৯]/g, (d) => BN.indexOf(d));
const toBn = (n) => String(n).replace(/\d/g, (d) => BN[d]);
// Chapters 2-15 are DOCX files that contain rendered page images only (no text). Titles read from their first page.
const IMAGE_TITLES = {
  2: 'নাগরিক ও রাষ্ট্রের সামাজিক চুক্তি',
  3: 'গণতন্ত্র, নির্বাচন ও জনগণের ক্ষমতা',
  4: 'সংসদ, রাজনৈতিক দল ও প্রতিনিধিত্বের সংস্কার',
  5: 'শিক্ষা, দক্ষতা ও মানবসম্পদ উন্নয়ন',
  6: 'জাতীয় Job Bank ও কর্মসংস্থানের নতুন কাঠামো',
  7: 'এক কোটি পরিবার ও Global Workforce',
  8: 'কৃষি, শিল্প ও উৎপাদনভিত্তিক অর্থনীতির ভিত্তি',
  9: 'ক্ষুদ্র, মাঝারি ও স্থানীয় ব্যবসার শক্তিশালীকরণ',
  10: 'বাজার, বাণিজ্য ও সরবরাহব্যবস্থার আধুনিকায়ন',
  11: 'মানবসম্পদ, শিল্প ও উৎপাদনের সম্প্রসারণ',
  12: 'অবকাঠামো, লজিস্টিকস ও নগর পরিবহন',
  13: 'সমন্বিত জ্বালানি, পানি, জলবায়ু ও দুর্যোগ সহনশীলতা নীতি',
  14: 'কৃষি, খাদ্যনিরাপত্তা ও গ্রামীণ অর্থনীতির আধুনিকায়ন',
  15: 'বিচারব্যবস্থা, আইনের শাসন ও ন্যায়বিচার',
};
const BN_WORDS = ['এক', 'দুই', 'তিন', 'চার', 'পাঁচ', 'ছয়', 'সাত', 'আট', 'নয়', 'দশ'];
// Chapters supplied as PDF (text layer is garbled for Bangla, so pages are rendered as images).
const PDF_TITLES = { 1: 'রাষ্ট্রচিন্তা ও বাংলাদেশের জাতীয় বাস্তবতা' };

/** Page images of a DOCX in document order. */
async function docxImages(file) {
  const zip = await JSZip.loadAsync(await readFile(file));
  const doc = await zip.file('word/document.xml').async('string');
  const rels = await zip.file('word/_rels/document.xml.rels').async('string');
  const target = Object.fromEntries([...rels.matchAll(/Id="([^"]+)"[^>]*Target="([^"]+)"/g)].map((m) => [m[1], m[2]]));
  const out = [];
  for (const [, id] of doc.matchAll(/r:embed="([^"]+)"/g)) {
    const t = target[id];
    if (!t || !/\.(png|jpe?g|webp)$/i.test(t)) continue;
    out.push({ name: path.basename(t), data: await zip.file('word/' + t.replace(/^\/?word\//, '')).async('nodebuffer') });
  }
  return out;
}

/** Renders a PDF to PNG page images (1224px wide) with PyMuPDF. Used when a chapter's text layer is unreliable. */
async function pdfImages(file) {
  const { execFileSync } = await import('node:child_process');
  const { mkdtempSync, readdirSync } = await import('node:fs');
  const os = await import('node:os');
  const dir = mkdtempSync(path.join(os.tmpdir(), 'pdfpages-'));
  execFileSync('python', ['-c', 'import pymupdf,sys\nd=pymupdf.open(sys.argv[1])\nfor i,p in enumerate(d): p.get_pixmap(dpi=144).save(f"{sys.argv[2]}/p{i:03d}.png")', file, dir]);
  const out = [];
  for (const f of readdirSync(dir).sort()) out.push({ name: f, data: await readFile(path.join(dir, f)) });
  return out;
}

// 1. Collect chapter files and their numbers (Bangla or English digits in file name).
// A PDF for a chapter number takes priority over a DOCX with the same number (rendered as page images).
const all = (await readdir(SRC)).filter((f) => /\.(docx|pdf)$/i.test(f) && !f.startsWith('~$'));
const numOf = (f) => Number((toEn(f).match(/(\d+)/) || [])[1]);
const pdfNums = new Set(all.filter((f) => /\.pdf$/i.test(f)).map(numOf));
const files = all.filter((f) => /\.pdf$/i.test(f) || !pdfNums.has(numOf(f)));
const chapters = [];
for (const f of files) {
  const m = toEn(f).match(/(\d+)/);
  if (!m) { console.warn('skip (no chapter number):', f); continue; }
  const n = Number(m[1]);
  if (/\.pdf$/i.test(f)) {
    const images = await pdfImages(path.join(SRC, f));
    const t = PDF_TITLES[n] ?? IMAGE_TITLES[n] ?? '';
    chapters.push({ n, file: f, title: `অধ্যায় ${toBn(n)}${t ? ': ' + t : ''}`, images });
    continue;
  }
  const raw = (await mammoth.extractRawText({ path: path.join(SRC, f) })).value;
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (raw.trim().length < 200) {
    const images = await docxImages(path.join(SRC, f));
    if (!images.length) { console.warn('skip (empty):', f); continue; }
    chapters.push({ n, file: f, title: `অধ্যায় ${toBn(n)}: ${IMAGE_TITLES[n] ?? ''}`.replace(/: $/, ''), images });
    continue;
  }
  // Title: the "অধ্যায় N[: Title]" line within the header block (header may start with the book title).
  const label = new RegExp(`^(অধ্যায়|অধ্যায়|Chapter)\\s*([${BN}0-9]+|${BN_WORDS.join('|')})\\s*[:।.\\-–—]?\\s*`, 'i');
  let li = lines.slice(0, 8).findIndex((l) => label.test(l));
  let title = '', i = 0;
  if (li >= 0) {
    title = lines[li].replace(label, '').trim();
    i = li + 1;
    if (!title) { title = lines[i] || ''; i++; }
  } else { title = lines[0]; i = 1; }
  // Drop repeated book title / subtitle lines in the header.
  while (i < lines.length && i < 12 && (lines[i].startsWith('জন আকাঙ্ক্ষার') || lines[i].startsWith('স্বতন্ত্রের রাষ্ট্রচিন্তা'))) i++;
  const body = lines.slice(i).join('\n\n');
  chapters.push({ n, file: f, title: `অধ্যায় ${toBn(n)}: ${title}`.slice(0, 200), body });
}
chapters.sort((a, b) => a.n - b.n);
const dup = chapters.filter((c, i) => i && c.n === chapters[i - 1].n);
if (dup.length) throw new Error('Duplicate chapter numbers: ' + dup.map((d) => d.file).join(', '));
const missing = [];
for (let k = 1; k <= chapters.at(-1).n; k++) if (!chapters.find((c) => c.n === k)) missing.push(k);
for (const c of chapters) console.log(String(c.n).padStart(2), c.images ? `${String(c.images.length).padStart(4)} page images` : `${String(c.body.length).padStart(7)} chars`, c.title.slice(0, 90));
if (missing.length) console.warn('MISSING chapters:', missing.join(', '));
if (process.env.DRY) process.exit(0);

// 2. Admin login.
const lr = await fetch(B + '/api/admin/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: process.env.ADMIN_EMAIL || 'admin@arggbd.com', password: process.env.ADMIN_PASS || 'admin123' }) });
if (!lr.ok) throw new Error('login failed ' + lr.status + ' ' + (await lr.text()));
const cookie = lr.headers.get('set-cookie').split(';')[0];
const call = async (m, u, body) => {
  const r = await fetch(B + u, { method: m, headers: { cookie, ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${m} ${u} -> ${r.status} ${JSON.stringify(j)}`);
  return j;
};

// 3. Find or create the book (free, public).
let book = (await call('GET', '/api/admin/books?limit=100&q=' + encodeURIComponent(TITLE))).books.find((b) => b.title === TITLE);
if (!book) {
  const authors = (await call('GET', '/api/admin/authors?limit=100')).authors ?? [];
  const author = authors.find((a) => (process.env.AUTHOR ? a.pen_name === process.env.AUTHOR : true));
  if (!author) throw new Error('No author found; set AUTHOR="pen name"');
  book = (await call('POST', '/api/admin/books', { title: TITLE, subtitle: SUBTITLE, language: 'bn', price_bdt: 0, preview_pages: 0, author_id: author.id,
    description: 'ভিশন ২০৩৫: অধ্যায়ভিত্তিক ডিজিটাল সংস্করণ। মুদ্রিত বইয়ের প্রতিটি অধ্যায়ের কিউআর কোড স্ক্যান করে সরাসরি সেই অধ্যায় পড়ুন।' })).book;
  console.log('created book', book.id, 'author', author.pen_name);
} else console.log('updating book', book.id);

// 4. Upload page images, then chapters (upsert by position, ids stay stable) -> review -> sign & publish.
for (const c of chapters.filter((x) => x.images)) {
  c.keys = [];
  for (const im of c.images) {
    const fd = new FormData();
    fd.append('page_image', new Blob([im.data]), im.name);
    const r = await fetch(`${B}/api/admin/books/${book.id}/publish`, { method: 'POST', headers: { cookie }, body: fd });
    const j = await r.json();
    if (!r.ok) throw new Error(`image upload ch${c.n}: ${r.status} ${JSON.stringify(j)}`);
    c.keys.push(j.key);
  }
  console.log(`uploaded ch${c.n}: ${c.keys.length} page images`);
}
const imp = await call('POST', `/api/admin/books/${book.id}/publish`, { action: 'chapters', chapters: chapters.map((c) => (c.keys ? { title: c.title, images: c.keys } : { title: c.title, body: c.body })) });
console.log('imported', imp.chapters.length, 'chapters,', imp.page_count, 'pages');
await call('POST', `/api/admin/books/${book.id}/publish`, { action: 'review' });
const pub = await call('POST', `/api/admin/books/${book.id}/publish`, { action: 'publish' });
console.log('published:', pub.status, '\nBook QR:', pub.qr.book);
for (const c of pub.qr.chapters) console.log(c.url, ' ', c.title.slice(0, 70));
console.log(`\nPrintable QR sheet: ${B}/dashboard/books/${book.id}/qr`);

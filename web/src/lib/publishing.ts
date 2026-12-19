import { q, tx } from './db';
import { HttpError } from './auth';
import { normalizeBangla, paginate, splitChapters } from './paginate';
import { savePrivate } from './storage';
import { hashBook, hashChapter, signHash } from './signature';
import { autoBijoyToUnicode } from './bijoy';

/** Extracts plain text and converts any legacy Bijoy (SutonnyMJ) paragraphs to Unicode. */
export async function extractText(name: string, buf: Buffer): Promise<string> {
  return autoBijoyToUnicode(await extractRaw(name, buf)).text;
}

/** Extracts plain text from an uploaded manuscript (.docx, .pdf, .txt, .md). */
async function extractRaw(name: string, buf: Buffer): Promise<string> {
  const n = name.toLowerCase();
  if (n.endsWith('.docx')) {
    const mammoth = await import('mammoth');
    return (await mammoth.extractRawText({ buffer: buf })).value;
  }
  if (n.endsWith('.pdf')) {
    const { extractText: pdfText, getDocumentProxy } = await import('unpdf');
    const pdf = await getDocumentProxy(new Uint8Array(buf));
    const { text } = await pdfText(pdf, { mergePages: false });
    return normalizeBangla((text as string[]).map((t) => t.replace(/[ \t]+\n/g, '\n').trim()).join('\n\n'));
  }
  if (/\.(txt|md)$/.test(n)) return buf.toString('utf8');
  throw new HttpError(415, 'Upload .docx, .pdf, .txt or .md');
}

/**
 * Replaces the content of a book's chapters. Book returns to draft (must be re-published / re-signed).
 * Chapters are upserted by position so chapter ids (and therefore printed chapter QR codes) stay stable
 * across manuscript revisions. Only chapters beyond the new count are removed.
 */
export const PAGE_IMG = '@img:';

export async function importChapters(bookId: string, parts: { title: string; body?: string; images?: string[] }[]) {
  const rows = parts
    .map((p) => ({ title: p.title, pages: p.images?.length ? p.images.map((k) => PAGE_IMG + k) : p.body?.trim() ? paginate(p.body) : [] }))
    .filter((p) => p.pages.length)
    .map((p, i) => ({ position: i + 1, title: p.title.slice(0, 200), pages: p.pages }));
  if (!rows.length) throw new HttpError(422, 'No readable text found in manuscript');
  const pageCount = rows.reduce((s, r) => s + r.pages.length, 0);
  await tx(async (c) => {
    // Chapter QR codes are printed in books, so a chapter of a book that was ever published can never be removed.
    const extra = await c.query<{ position: number }>(
      `select ch.position from chapters ch join books b on b.id = ch.book_id
        where ch.book_id = $1 and ch.position > $2 and b.published_at is not null order by ch.position`,
      [bookId, rows.length],
    );
    if (extra.rows.length) {
      throw new HttpError(409, `This book is published and its chapter QR codes are permanent. The new content has ${rows.length} chapters but chapter(s) ${extra.rows.map((r) => r.position).join(', ')} already exist. Upload all chapters.`);
    }
    await c.query('delete from chapters where book_id = $1 and position > $2', [bookId, rows.length]);
    for (const r of rows) {
      const u = await c.query(
        'update chapters set title = $3, pages = $4, content_hash = null, signature = null where book_id = $1 and position = $2',
        [bookId, r.position, r.title, JSON.stringify(r.pages)],
      );
      if (!u.rowCount) await c.query('insert into chapters (book_id, position, title, pages) values ($1,$2,$3,$4)', [bookId, r.position, r.title, JSON.stringify(r.pages)]);
    }
    await c.query(`update books set page_count = $2, signature = null, content_hash = null, status = case when status = 'published' then 'draft' else status end, updated_at = now() where id = $1`, [bookId, pageCount]);
  });
  return { chapters: rows.map((r) => ({ title: r.title, pages: r.pages.length })), page_count: pageCount };
}

export async function importFile(bookId: string, name: string, buf: Buffer) {
  if (buf.length > 20 * 1024 * 1024) throw new HttpError(413, 'Max 20MB');
  const text = await extractText(name, buf);
  await savePrivate(`manuscripts/${bookId}`, name, buf);
  return importChapters(bookId, splitChapters(text));
}

/** Digitally signs every chapter + the whole book, then publishes. */
export async function publishBook(bookId: string) {
  const chapters = await q<{ id: string; title: string; pages: string[] }>('select id, title, pages from chapters where book_id = $1 order by position', [bookId]);
  if (!chapters.length) throw new HttpError(400, 'Upload a manuscript first');
  const hashes = chapters.map((c) => hashChapter(c.title, c.pages));
  const bookHash = hashBook(bookId, hashes);
  await tx(async (c) => {
    for (let i = 0; i < chapters.length; i++) await c.query('update chapters set content_hash = $2, signature = $3 where id = $1', [chapters[i].id, hashes[i], signHash(hashes[i])]);
    await c.query(`update books set content_hash = $2, signature = $3, signed_at = now(), status = 'published', published_at = coalesce(published_at, now()), updated_at = now() where id = $1`, [bookId, bookHash, signHash(bookHash)]);
  });
  return { chapters, bookHash };
}

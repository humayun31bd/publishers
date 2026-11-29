import { NextResponse } from 'next/server';
import { requireAdmin, HttpError } from '@/lib/auth';
import { one, q } from '@/lib/db';
import { handle, slugify } from '@/lib/http';
import { importFile, publishBook } from '@/lib/publishing';

/** Admin: list every book (any author, any status). */
export const GET = handle(async () => {
  await requireAdmin();
  const books = await q(
    `select b.id, b.slug, b.title, b.status, b.price_minor, b.page_count, b.created_at, a.pen_name as author, a.id as author_id
       from books b join authors a on a.id = b.author_id order by b.created_at desc`,
  );
  const authors = await q('select id, pen_name from authors order by pen_name');
  return NextResponse.json({ books, authors });
});

/**
 * Admin: create a book from an uploaded manuscript (multipart):
 * file, title, author_id (or new author_name), price_bdt (0 = free), publish ("1" to sign+publish).
 */
export const POST = handle(async (req: Request) => {
  await requireAdmin();
  const f = await req.formData();
  const file = f.get('file');
  if (!(file instanceof File)) throw new HttpError(400, 'file required');
  const title = String(f.get('title') || file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ')).trim().slice(0, 200);
  const price = Number(f.get('price_bdt') || 0);
  if (!Number.isFinite(price) || price < 0) throw new HttpError(400, 'bad price');
  let authorId = String(f.get('author_id') || '');
  if (!authorId) {
    const name = String(f.get('author_name') || 'ARGG Publications').trim();
    const a = (await one('select id from authors where pen_name = $1', [name])) ?? (await one('insert into authors (slug, pen_name, verified) values ($1,$2,true) returning id', [slugify(name), name]));
    authorId = a.id;
  }
  const book = await one(
    `insert into books (author_id, slug, title, description, language, price_minor, preview_pages) values ($1,$2,$3,$4,$5,$6,2) returning *`,
    [authorId, slugify(title), title, String(f.get('description') || '') || null, String(f.get('language') || 'en'), Math.round(price * 100)],
  );
  const imported = await importFile(book.id, file.name, Buffer.from(await file.arrayBuffer()));
  const publish = f.get('publish') === '1';
  if (publish) await publishBook(book.id);
  return NextResponse.json({ book: { ...book, status: publish ? 'published' : 'draft' }, ...imported }, { status: 201 });
});

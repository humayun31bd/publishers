import { NextResponse } from 'next/server';
import { requireAuthor, HttpError } from '@/lib/auth';
import { one, q } from '@/lib/db';
import { handle, slugify } from '@/lib/http';
import { BookInput } from '@/lib/schemas';

export const GET = handle(async () => {
  const { author } = await requireAuthor();
  if (!author) return NextResponse.json({ books: [] });
  return NextResponse.json({ books: await q('select * from books where author_id = $1 order by created_at desc', [author.id]) });
});

export const POST = handle(async (req: Request) => {
  const { author } = await requireAuthor();
  if (!author) throw new HttpError(403, 'Create your author profile first');
  const b = BookInput.parse(await req.json());
  const book = await one(
    `insert into books (author_id, slug, title, subtitle, description, language, isbn, cover_url, price_minor, preview_pages, category_id)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning *`,
    [author.id, slugify(b.title), b.title, b.subtitle ?? null, b.description ?? null, b.language, b.isbn ?? null, b.cover_url || null, Math.round(b.price_bdt * 100), b.preview_pages, b.category_id ?? null],
  );
  return NextResponse.json({ book }, { status: 201 });
});

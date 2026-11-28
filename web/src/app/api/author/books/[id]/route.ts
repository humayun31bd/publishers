import { NextResponse } from 'next/server';
import { ownBook } from '@/lib/ownership';
import { one, q } from '@/lib/db';
import { handle } from '@/lib/http';
import { BookInput } from '@/lib/schemas';

type P = { params: Promise<{ id: string }> };

export const GET = handle(async (_r: Request, { params }: P) => {
  const { id } = await params;
  const { book } = await ownBook(id);
  const chapters = await q('select id, position, title, jsonb_array_length(pages) as page_count, signature is not null as signed from chapters where book_id = $1 order by position', [id]);
  return NextResponse.json({ book, chapters });
});

const MAP: Record<string, string> = { title: 'title', subtitle: 'subtitle', description: 'description', language: 'language', isbn: 'isbn', preview_pages: 'preview_pages', category_id: 'category_id' };

export const PATCH = handle(async (req: Request, { params }: P) => {
  const { id } = await params;
  await ownBook(id);
  const b = BookInput.partial().parse(await req.json());
  const sets: string[] = [];
  const vals: unknown[] = [id];
  for (const [k, col] of Object.entries(MAP)) if ((b as any)[k] !== undefined) { vals.push((b as any)[k]); sets.push(`${col} = $${vals.length}`); }
  if (b.price_bdt !== undefined) { vals.push(Math.round(b.price_bdt * 100)); sets.push(`price_minor = $${vals.length}`); }
  if (b.cover_url !== undefined) { vals.push(b.cover_url || null); sets.push(`cover_url = $${vals.length}`); }
  const book = await one(`update books set ${[...sets, 'updated_at = now()'].join(', ')} where id = $1 returning *`, vals);
  return NextResponse.json({ book });
});

import { NextResponse } from 'next/server';
import { ownBook } from '@/lib/ownership';
import { supabaseAdmin } from '@/lib/supabase/server';
import { handle } from '@/lib/http';
import { BookInput } from '@/lib/schemas';

type P = { params: Promise<{ id: string }> };

export const GET = handle(async (_r: Request, { params }: P) => {
  const { id } = await params;
  const { book } = await ownBook(id);
  const { data: chapters } = await supabaseAdmin().from('chapters').select('id, position, title, pages, signature').eq('book_id', id).order('position');
  return NextResponse.json({
    book,
    chapters: (chapters ?? []).map((c) => ({ id: c.id, position: c.position, title: c.title, page_count: (c.pages as string[]).length, signed: !!c.signature })),
  });
});

export const PATCH = handle(async (req: Request, { params }: P) => {
  const { id } = await params;
  await ownBook(id);
  const { price_bdt, cover_url, ...b } = BookInput.partial().parse(await req.json());
  const patch: Record<string, unknown> = { ...b, updated_at: new Date().toISOString() };
  if (price_bdt !== undefined) patch.price_minor = Math.round(price_bdt * 100);
  if (cover_url !== undefined) patch.cover_url = cover_url || null;
  const { data, error } = await supabaseAdmin().from('books').update(patch).eq('id', id).select().single();
  if (error) throw error;
  return NextResponse.json({ book: data });
});

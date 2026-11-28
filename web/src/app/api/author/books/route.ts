import { NextResponse } from 'next/server';
import { requireAuthor, HttpError } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase/server';
import { handle, slugify } from '@/lib/http';
import { BookInput } from '@/lib/schemas';

export const GET = handle(async () => {
  const { author } = await requireAuthor();
  if (!author) return NextResponse.json({ books: [] });
  const { data } = await supabaseAdmin().from('books').select('*').eq('author_id', author.id).order('created_at', { ascending: false });
  return NextResponse.json({ books: data });
});

export const POST = handle(async (req: Request) => {
  const { author } = await requireAuthor();
  if (!author) throw new HttpError(403, 'Create your author profile first');
  const { price_bdt, cover_url, ...b } = BookInput.parse(await req.json());
  const { data, error } = await supabaseAdmin()
    .from('books')
    .insert({ ...b, cover_url: cover_url || null, price_minor: Math.round(price_bdt * 100), author_id: author.id, slug: slugify(b.title) })
    .select()
    .single();
  if (error) throw error;
  return NextResponse.json({ book: data }, { status: 201 });
});

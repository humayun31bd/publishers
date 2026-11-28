import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/server';
import { handle } from '@/lib/http';

export const GET = handle(async (req: NextRequest) => {
  const q = req.nextUrl.searchParams.get('q');
  const category = req.nextUrl.searchParams.get('category');
  let query = supabaseAdmin()
    .from('books')
    .select('id, slug, title, subtitle, cover_url, price_minor, currency, language, page_count, published_at, authors(id, slug, pen_name, photo_url), categories(slug, name)')
    .eq('status', 'published')
    .order('published_at', { ascending: false })
    .limit(60);
  if (q) query = query.ilike('title', `%${q}%`);
  if (category) query = query.eq('categories.slug', category);
  const { data, error } = await query;
  if (error) throw error;
  return NextResponse.json({ books: data });
});

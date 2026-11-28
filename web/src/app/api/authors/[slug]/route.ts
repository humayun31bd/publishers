import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/server';
import { handle } from '@/lib/http';

export const GET = handle(async (_req: Request, { params }: { params: Promise<{ slug: string }> }) => {
  const { slug } = await params;
  const db = supabaseAdmin();
  const { data: author } = await db
    .from('authors')
    .select('id, slug, pen_name, full_name, photo_url, cover_url, bio, biography_long, nationality, location, website, socials, genres, awards, education, verified, created_at')
    .eq('slug', slug)
    .maybeSingle();
  if (!author) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const { data: books } = await db
    .from('books')
    .select('id, slug, title, cover_url, price_minor, published_at')
    .eq('author_id', author.id)
    .eq('status', 'published')
    .order('published_at', { ascending: false });
  return NextResponse.json({ author, books });
});

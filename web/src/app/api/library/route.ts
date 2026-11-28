import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase/server';
import { handle } from '@/lib/http';

export const GET = handle(async () => {
  const user = await requireUser();
  const db = supabaseAdmin();
  const [{ data: purchases }, { data: progress }] = await Promise.all([
    db.from('purchases').select('book_id, license_code, created_at, books(id, slug, title, cover_url, page_count, authors(pen_name))').eq('user_id', user.id).order('created_at', { ascending: false }),
    db.from('reading_progress').select('book_id, page').eq('user_id', user.id),
  ]);
  const pmap = new Map((progress ?? []).map((p) => [p.book_id, p.page]));
  return NextResponse.json({ books: (purchases ?? []).map((p: any) => ({ ...p.books, license_code: p.license_code, last_page: pmap.get(p.book_id) ?? 0 })) });
});

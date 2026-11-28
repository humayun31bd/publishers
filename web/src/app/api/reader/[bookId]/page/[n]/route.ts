import { NextRequest, NextResponse } from 'next/server';
import { getUser, canRead } from '@/lib/auth';
import { verifyReaderToken } from '@/lib/reader-token';
import { supabaseAdmin } from '@/lib/supabase/server';
import { loadPage } from '@/lib/books';
import { rateLimit } from '@/lib/rate-limit';
import { handle } from '@/lib/http';

/** Returns ONE page of text. Gate: preview pages are public, others need purchase + valid reader token. */
export const GET = handle(async (req: NextRequest, { params }: { params: Promise<{ bookId: string; n: string }> }) => {
  const { bookId, n } = await params;
  const page = Number.parseInt(n, 10);
  if (!Number.isInteger(page) || page < 0) return NextResponse.json({ error: 'Bad page' }, { status: 400 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0] ?? 'local';
  const user = await getUser();
  if (!rateLimit(`${user?.id ?? ip}:${bookId}`, 40, 60_000))
    return NextResponse.json({ error: 'Too many page requests. Slow down.' }, { status: 429 });

  const { data: book } = await supabaseAdmin().from('books').select('preview_pages, page_count, status').eq('id', bookId).maybeSingle();
  if (!book) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  if (page >= book.page_count) return NextResponse.json({ error: 'Out of range' }, { status: 404 });

  const isPreview = book.status === 'published' && page < book.preview_pages;
  if (!isPreview) {
    const access = await canRead(user?.id ?? null, bookId);
    if (!access.ok) return NextResponse.json({ error: 'Purchase required', reason: access.reason }, { status: 402 });
    if (!verifyReaderToken(req.headers.get('x-reader-token'), user!.id, bookId))
      return NextResponse.json({ error: 'Reader session expired' }, { status: 401 });
  }

  const data = await loadPage(bookId, page);
  if (!data) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  if (user) {
    const db = supabaseAdmin();
    await Promise.all([
      db.from('reader_access_log').insert({ user_id: user.id, book_id: bookId, page, ip }),
      db.from('reading_progress').upsert({ user_id: user.id, book_id: bookId, page, updated_at: new Date().toISOString() }),
    ]);
  }
  return NextResponse.json({ page, ...data }, { headers: { 'Cache-Control': 'no-store, private' } });
});

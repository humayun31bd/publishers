import { NextRequest, NextResponse } from 'next/server';
import { getUser, canRead, isUuid } from '@/lib/auth';
import { verifyReaderToken } from '@/lib/reader-token';
import { one } from '@/lib/db';
import { loadPage } from '@/lib/books';
import { rateLimit } from '@/lib/rate-limit';
import { handle } from '@/lib/http';

/** Returns ONE page of text. Preview pages are public, others need purchase + valid reader token. */
export const GET = handle(async (req: NextRequest, { params }: { params: Promise<{ bookId: string; n: string }> }) => {
  const { bookId, n } = await params;
  const page = Number.parseInt(n, 10);
  if (!isUuid(bookId) || !Number.isInteger(page) || page < 0) return NextResponse.json({ error: 'Bad request' }, { status: 400 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0] ?? 'local';
  const user = await getUser();
  if (!rateLimit(`${user?.id ?? ip}:${bookId}`, 40, 60_000)) return NextResponse.json({ error: 'Too many page requests. Slow down.' }, { status: 429 });

  const book = await one('select preview_pages, page_count, status from books where id = $1', [bookId]);
  if (!book) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  if (page >= book.page_count) return NextResponse.json({ error: 'Out of range' }, { status: 404 });

  const isPreview = book.status === 'published' && page < book.preview_pages;
  if (!isPreview) {
    const access = await canRead(user?.id ?? null, bookId);
    if (!access.ok) return NextResponse.json({ error: 'Purchase required', reason: access.reason }, { status: 402 });
    if (access.reason !== 'free' && !verifyReaderToken(req.headers.get('x-reader-token'), user!.id, bookId)) return NextResponse.json({ error: 'Reader session expired' }, { status: 401 });
  }

  const data = await loadPage(bookId, page);
  if (!data) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  if (user) {
    await Promise.all([
      one('insert into reader_access_log (user_id, book_id, page, ip) values ($1,$2,$3,$4)', [user.id, bookId, page, ip]),
      one(`insert into reading_progress (user_id, book_id, page) values ($1,$2,$3) on conflict (user_id, book_id) do update set page = excluded.page, updated_at = now()`, [user.id, bookId, page]),
    ]);
  }
  return NextResponse.json({ page, ...data }, { headers: { 'Cache-Control': 'no-store, private' } });
});

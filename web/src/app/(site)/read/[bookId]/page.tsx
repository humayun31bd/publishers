import { notFound } from 'next/navigation';
import { getBookPublic } from '@/lib/books';
import { getSessionUser as getUser } from '@/lib/session';
import FlipReader from '@/components/FlipReader';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Reader', robots: { index: false } };

export default async function ReadPage({ params, searchParams }: { params: Promise<{ bookId: string }>; searchParams: Promise<{ c?: string; p?: string }> }) {
  const { bookId } = await params;
  const sp = await searchParams;
  const res = await getBookPublic(bookId);
  if (!res) notFound();
  const user = await getUser();
  // ?c=<chapterId> (from chapter QR) or ?p=<page number, 1-based> opens the reader at that spot.
  const ch = sp.c ? res.toc.find((t) => t.id === sp.c) : undefined;
  const p = Number.parseInt(sp.p ?? '', 10);
  const initialPage = ch ? ch.page_start : Number.isInteger(p) && p > 0 ? Math.min(p - 1, Math.max(res.book.page_count - 1, 0)) : 0;
  return (
    <FlipReader
      key={initialPage}
      initialPage={initialPage}
      bookId={res.book.id}
      slug={res.book.slug}
      title={res.book.title}
      pageCount={res.book.page_count}
      previewPages={res.book.preview_pages}
      toc={res.toc}
      loggedIn={!!user}
      free={res.book.price_minor === 0}
    />
  );
}

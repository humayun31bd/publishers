import { notFound } from 'next/navigation';
import { getBookPublic } from '@/lib/books';
import { getSessionUser as getUser } from '@/lib/session';
import FlipReader from '@/components/FlipReader';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Reader', robots: { index: false } };

export default async function ReadPage({ params }: { params: Promise<{ bookId: string }> }) {
  const { bookId } = await params;
  const res = await getBookPublic(bookId);
  if (!res) notFound();
  const user = await getUser();
  return (
    <FlipReader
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

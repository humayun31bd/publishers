import { redirect, notFound } from 'next/navigation';
import { one } from '@/lib/db';
import { isUuid } from '@/lib/auth';

/** QR entry points: /q/b/{bookId} -> book page, /q/c/{chapterId} -> reader opened at that chapter. */
export default async function QrResolve({ params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await params;
  if (!isUuid(id)) notFound();
  if (kind === 'b') {
    const b = await one('select slug from books where id = $1', [id]);
    if (b) redirect(`/books/${encodeURIComponent(b.slug)}`);
  }
  if (kind === 'c') {
    const c = await one('select c.id, c.book_id from chapters c join books b on b.id = c.book_id where c.id = $1', [id]);
    if (c) redirect(`/read/${c.book_id}?c=${c.id}`);
  }
  notFound();
}

import Link from 'next/link';
import { notFound } from 'next/navigation';
import { one } from '@/lib/db';
import { getUser, isUuid } from '@/lib/auth';
import { qrDataUrl, chapterQrUrl } from '@/lib/qr';
import Comments from '@/components/Comments';

export const dynamic = 'force-dynamic';

export default async function ChapterPage({ params }: { params: Promise<{ slug: string; chapterId: string }> }) {
  const { slug: rawSlug, chapterId } = await params;
  let slug = rawSlug;
  try { slug = decodeURIComponent(rawSlug).normalize('NFC'); } catch { /* keep raw */ }
  if (!isUuid(chapterId)) notFound();
  const c = await one(
    `select c.id, c.title, c.position, c.signature, json_build_object('id', b.id, 'slug', b.slug, 'title', b.title, 'status', b.status) as books
     from chapters c join books b on b.id = c.book_id where c.id = $1`,
    [chapterId],
  );
  const book: any = c?.books;
  if (!c || book?.slug !== slug || book.status !== 'published') notFound();
  const user = await getUser();
  const qr = await qrDataUrl(chapterQrUrl(c.id));
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link href={`/books/${encodeURIComponent(slug)}`} className="text-sm text-brand">← {book.title}</Link>
      <div className="card flex items-center gap-4 p-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={qr} alt="Chapter QR" className="w-28" />
        <div>
          <div className="text-sm text-stone-500">Chapter {c.position}</div>
          <h1 className="font-serif text-2xl font-bold">{c.title}</h1>
          {c.signature && <div className="text-xs text-brand">🔏 Digitally signed chapter</div>}
          <Link href={`/read/${book.id}?c=${c.id}`} className="btn mt-2">Read this chapter</Link>
        </div>
      </div>
      <Comments chapterId={c.id} loggedIn={!!user} />
    </div>
  );
}

import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getBookPublic } from '@/lib/books';
import { canRead } from '@/lib/auth';
import { getSessionUser as getUser } from '@/lib/session';
import { formatBDT } from '@/lib/http';
import { qrDataUrl, bookQrUrl } from '@/lib/qr';
import AddToCart from '@/components/AddToCart';

export const dynamic = 'force-dynamic';

export default async function BookPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const res = await getBookPublic(slug);
  if (!res || res.book.status !== 'published') notFound();
  const { book, toc } = res;
  const a: any = book.authors;
  const user = await getUser();
  const access = await canRead(user?.id ?? null, book.id);
  const qr = await qrDataUrl(bookQrUrl(book.id));
  return (
    <div className="grid gap-8 md:grid-cols-[260px_1fr]">
      <div className="space-y-4">
        <div className="aspect-[2/3] overflow-hidden rounded-xl bg-gradient-to-br from-brand to-brand-light shadow-lg">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {book.cover_url ? <img src={book.cover_url} alt={book.title} className="h-full w-full object-cover" draggable={false} /> : <div className="flex h-full items-center justify-center p-4 text-center font-serif text-2xl text-white">{book.title}</div>}
        </div>
        <div className="card p-4 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt="Book QR" className="mx-auto w-40" />
          <div className="mt-1 text-xs text-stone-500">Scan to open this book</div>
        </div>
      </div>
      <div className="space-y-5">
        <div>
          <h1 className="font-serif text-3xl font-bold">{book.title}</h1>
          {book.subtitle && <p className="text-lg text-stone-600">{book.subtitle}</p>}
          <Link href={`/authors/${a?.slug}`} className="mt-1 inline-block text-brand">{a?.pen_name}</Link>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-2xl font-bold text-brand">{book.price_minor ? (book.print_price_minor != null && book.print_price_minor !== book.price_minor ? `Printed ${formatBDT(book.print_price_minor)} • eBook ${formatBDT(book.price_minor)}` : formatBDT(book.price_minor)) : 'Free'}</span>
          {access.ok ? (
            <>
              <Link href={`/read/${book.id}`} className="btn">{book.price_minor === 0 ? '📖 Read full book free' : 'Read now'}</Link>
              {book.price_minor === 0 && <span className="text-sm text-stone-500">All {book.page_count} pages, no login needed</span>}
            </>
          ) : (
            <>
              <AddToCart bookId={book.id} loggedIn={!!user} />
              {book.preview_pages > 0 && <Link href={`/read/${book.id}`} className="btn-outline">Preview {book.preview_pages} pages</Link>}
            </>
          )}
        </div>
        <div className="flex items-center gap-2 rounded-lg bg-brand/5 p-3 text-sm">
          <span>🔏</span>
          <span>Digitally signed by ARGG Publications{book.signed_at && ` on ${new Date(book.signed_at).toLocaleDateString()}`}. </span>
          <Link href={`/verify/${book.id}`} className="text-brand underline">Verify</Link>
        </div>
        {book.description && <p className="whitespace-pre-wrap leading-relaxed">{book.description}</p>}
        <div className="card divide-y">
          <div className="p-4 font-semibold">Chapters ({toc.length}) • {book.page_count} pages</div>
          {toc.map((c) => (
            <Link key={c.id} href={`/books/${book.slug}/chapters/${c.id}`} className="flex items-center justify-between p-4 hover:bg-stone-50">
              <span>{c.position}. {c.title}</span>
              <span className="text-xs text-stone-500">{c.page_count} pages • QR • comments</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

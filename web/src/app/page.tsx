import Link from 'next/link';
import { supabaseAdmin } from '@/lib/supabase/server';
import BookCard from '@/components/BookCard';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const db = supabaseAdmin();
  const [{ data: books }, { data: authors }] = await Promise.all([
    db.from('books').select('id, slug, title, cover_url, price_minor, authors(pen_name)').eq('status', 'published').order('published_at', { ascending: false }).limit(12),
    db.from('authors').select('slug, pen_name, photo_url, verified').limit(8),
  ]);
  return (
    <div className="space-y-10">
      <section className="rounded-2xl bg-gradient-to-br from-brand to-brand-light p-8 text-white">
        <h1 className="font-serif text-3xl font-bold md:text-5xl">পড়ুন, পাতায় পাতায়</h1>
        <p className="mt-3 max-w-xl opacity-90">Digitally signed books from authors across Bangladesh. Scan a chapter QR to join the discussion.</p>
        <div className="mt-6 flex gap-3">
          <Link href="/books" className="rounded-lg bg-white px-5 py-2 font-medium text-brand">Browse books</Link>
          <Link href="/dashboard" className="rounded-lg border border-white px-5 py-2">Publish your book</Link>
        </div>
      </section>
      <section>
        <h2 className="mb-4 text-xl font-semibold">New releases</h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">
          {(books ?? []).map((b: any) => <BookCard key={b.id} b={b} />)}
          {!books?.length && <p className="col-span-full text-stone-500">No books published yet.</p>}
        </div>
      </section>
      <section>
        <h2 className="mb-4 text-xl font-semibold">Authors</h2>
        <div className="flex gap-4 overflow-x-auto pb-2">
          {(authors ?? []).map((a) => (
            <Link key={a.slug} href={`/authors/${a.slug}`} className="w-24 shrink-0 text-center">
              <div className="mx-auto h-20 w-20 overflow-hidden rounded-full bg-stone-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {a.photo_url && <img src={a.photo_url} alt={a.pen_name} className="h-full w-full object-cover" />}
              </div>
              <div className="mt-1 truncate text-sm">{a.pen_name}{a.verified && ' ✓'}</div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

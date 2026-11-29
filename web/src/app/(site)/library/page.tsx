import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getUser } from '@/lib/auth';
import { getLibrary } from '@/lib/books';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'My Library' };

export default async function Library({ searchParams }: { searchParams: Promise<{ paid?: string }> }) {
  const user = await getUser();
  if (!user) redirect('/login?next=/library');
  const { paid } = await searchParams;
  const books = await getLibrary(user.id);
  return (
    <div className="space-y-4">
      {paid && <div className="rounded bg-emerald-50 p-3 text-emerald-800">Payment successful! Your books are ready.</div>}
      <h1 className="text-2xl font-semibold">My Library</h1>
      {!books.length && <p className="text-stone-500">No books yet. <Link className="text-brand" href="/books">Browse</Link></p>}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 md:grid-cols-6">
        {books.map((b: any) => {
          const pct = b.started && b.page_count ? Math.round(((b.last_page + 1) / b.page_count) * 100) : 0;
          return (
            <Link key={b.id} href={`/read/${b.id}`}>
              <div className="aspect-[2/3] overflow-hidden rounded-lg bg-gradient-to-br from-brand to-brand-light shadow">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {b.cover_url ? <img src={b.cover_url} alt="" className="h-full w-full object-cover" /> : <div className="p-3 font-serif text-white">{b.title}</div>}
              </div>
              <div className="mt-1 text-sm font-medium">{b.title}</div>
              <div className="h-1 rounded bg-stone-200"><div className="h-1 rounded bg-brand" style={{ width: `${pct}%` }} /></div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

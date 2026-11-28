import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getUser } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'My Library' };

export default async function Library({ searchParams }: { searchParams: Promise<{ paid?: string }> }) {
  const user = await getUser();
  if (!user) redirect('/login?next=/library');
  const { paid } = await searchParams;
  const db = supabaseAdmin();
  const [{ data: p }, { data: prog }] = await Promise.all([
    db.from('purchases').select('book_id, books(id, slug, title, cover_url, page_count, authors(pen_name))').eq('user_id', user.id),
    db.from('reading_progress').select('book_id, page').eq('user_id', user.id),
  ]);
  const pm = new Map((prog ?? []).map((x) => [x.book_id, x.page]));
  return (
    <div className="space-y-4">
      {paid && <div className="rounded bg-emerald-50 p-3 text-emerald-800">Payment successful! Your books are ready.</div>}
      <h1 className="text-2xl font-semibold">My Library</h1>
      {!p?.length && <p className="text-stone-500">No books yet. <Link className="text-brand" href="/books">Browse</Link></p>}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 md:grid-cols-6">
        {(p ?? []).map((x: any) => {
          const b = x.books; const pct = b.page_count ? Math.round((((pm.get(b.id) ?? 0) + 1) / b.page_count) * 100) : 0;
          return (
            <Link key={b.id} href={`/read/${b.id}`}>
              <div className="aspect-[2/3] overflow-hidden rounded-lg bg-gradient-to-br from-brand to-brand-light shadow">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {b.cover_url ? <img src={b.cover_url} alt="" className="h-full w-full object-cover" /> : <div className="p-3 font-serif text-white">{b.title}</div>}
              </div>
              <div className="mt-1 text-sm font-medium">{b.title}</div>
              <div className="h-1 rounded bg-stone-200"><div className="h-1 rounded bg-brand" style={{ width: `${pm.has(b.id) ? pct : 0}%` }} /></div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

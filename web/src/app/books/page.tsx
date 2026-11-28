import { supabaseAdmin } from '@/lib/supabase/server';
import BookCard from '@/components/BookCard';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Books' };

export default async function Books({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  let query = supabaseAdmin().from('books').select('id, slug, title, cover_url, price_minor, authors(pen_name)').eq('status', 'published').order('published_at', { ascending: false }).limit(60);
  if (q) query = query.ilike('title', `%${q}%`);
  const { data } = await query;
  return (
    <div>
      <form className="mb-6"><input name="q" defaultValue={q} placeholder="Search books…" className="input" /></form>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">
        {(data ?? []).map((b: any) => <BookCard key={b.id} b={b} />)}
      </div>
    </div>
  );
}

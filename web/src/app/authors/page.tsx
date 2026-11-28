import Link from 'next/link';
import { supabaseAdmin } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Authors' };

export default async function Authors() {
  const { data } = await supabaseAdmin().from('authors').select('slug, pen_name, photo_url, bio, verified').order('pen_name');
  return (
    <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
      {(data ?? []).map((a) => (
        <Link key={a.slug} href={`/authors/${a.slug}`} className="card flex gap-3 p-4">
          <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full bg-stone-200">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {a.photo_url && <img src={a.photo_url} alt="" className="h-full w-full object-cover" />}
          </div>
          <div>
            <div className="font-semibold">{a.pen_name} {a.verified && <span className="text-brand">✓</span>}</div>
            <p className="line-clamp-2 text-sm text-stone-500">{a.bio}</p>
          </div>
        </Link>
      ))}
    </div>
  );
}

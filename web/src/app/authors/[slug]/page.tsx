import { notFound } from 'next/navigation';
import { supabaseAdmin } from '@/lib/supabase/server';
import BookCard from '@/components/BookCard';

export const dynamic = 'force-dynamic';

export default async function AuthorProfile({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const db = supabaseAdmin();
  const { data: a } = await db.from('authors').select('*').eq('slug', slug).maybeSingle();
  if (!a) notFound();
  const { data: books } = await db.from('books').select('id, slug, title, cover_url, price_minor').eq('author_id', a.id).eq('status', 'published');
  const socials = Object.entries((a.socials ?? {}) as Record<string, string>).filter(([, v]) => v);
  return (
    <div className="space-y-6">
      <div className="card overflow-hidden">
        <div className="h-40 bg-gradient-to-r from-brand to-brand-light" style={a.cover_url ? { backgroundImage: `url(${a.cover_url})`, backgroundSize: 'cover' } : undefined} />
        <div className="-mt-12 flex flex-col items-center gap-2 p-6 text-center md:flex-row md:items-end md:text-left">
          <div className="h-28 w-28 overflow-hidden rounded-full border-4 border-white bg-stone-200">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {a.photo_url && <img src={a.photo_url} alt={a.pen_name} className="h-full w-full object-cover" />}
          </div>
          <div className="md:ml-4">
            <h1 className="font-serif text-2xl font-bold">{a.pen_name} {a.verified && <span className="text-brand" title="Verified">✓</span>}</h1>
            {a.full_name && <div className="text-stone-500">{a.full_name}</div>}
            <div className="text-sm text-stone-500">{[a.location, a.nationality].filter(Boolean).join(' • ')}</div>
          </div>
        </div>
      </div>
      <div className="grid gap-6 md:grid-cols-3">
        <div className="space-y-4 md:col-span-2">
          {a.bio && <p className="text-lg">{a.bio}</p>}
          {a.biography_long && <div className="card whitespace-pre-wrap p-5 leading-relaxed">{a.biography_long}</div>}
          <h2 className="text-xl font-semibold">Books by {a.pen_name}</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">{(books ?? []).map((b) => <BookCard key={b.id} b={b} />)}</div>
        </div>
        <aside className="card space-y-4 p-5 text-sm">
          {!!a.genres?.length && <div><b>Genres</b><div className="mt-1 flex flex-wrap gap-1">{a.genres.map((g: string) => <span key={g} className="rounded bg-brand/10 px-2 py-0.5">{g}</span>)}</div></div>}
          {!!a.awards?.length && <div><b>Awards</b><ul className="mt-1 list-disc pl-4">{a.awards.map((w: any, i: number) => <li key={i}>{w.title} {w.year && `(${w.year})`}</li>)}</ul></div>}
          {!!a.education?.length && <div><b>Education</b><ul className="mt-1 list-disc pl-4">{a.education.map((e: any, i: number) => <li key={i}>{e.degree}{e.institution && `, ${e.institution}`} {e.year}</li>)}</ul></div>}
          {a.website && <div><b>Website</b><br /><a className="text-brand underline" href={a.website} target="_blank" rel="noopener">{a.website}</a></div>}
          {!!socials.length && <div><b>Social</b><div className="mt-1 flex flex-col">{socials.map(([k, v]) => <a key={k} className="text-brand underline" href={v} target="_blank" rel="noopener">{k}</a>)}</div></div>}
        </aside>
      </div>
    </div>
  );
}

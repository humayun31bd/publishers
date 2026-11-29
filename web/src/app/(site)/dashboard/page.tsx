'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';

export default function Dashboard() {
  const [author, setAuthor] = useState<any>(undefined);
  const [books, setBooks] = useState<any[]>([]);
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState(150);
  const [err, setErr] = useState('');
  const load = async () => {
    const r = await fetch('/api/author/profile');
    if (r.status === 401) { location.href = '/login?next=/dashboard'; return; }
    const j = await r.json(); setAuthor(j.author);
    if (j.author) setBooks((await (await fetch('/api/author/books')).json()).books ?? []);
  };
  useEffect(() => { load(); }, []);
  async function create() {
    const r = await fetch('/api/author/books', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title, price_bdt: price }) });
    const j = await r.json();
    if (!r.ok) return setErr(j.error);
    location.href = `/dashboard/books/${j.book.id}`;
  }
  if (author === undefined) return <p>Loading…</p>;
  if (!author) return (
    <div className="card mx-auto max-w-lg space-y-3 p-6 text-center">
      <h1 className="text-xl font-semibold">Become an author</h1>
      <p className="text-stone-600">Create your author profile to upload and publish digital books.</p>
      <Link href="/dashboard/profile" className="btn">Create author profile</Link>
    </div>
  );
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold">Author Studio</h1>
        <Link href="/dashboard/profile" className="btn-outline ml-auto">Edit profile</Link>
        <Link href={`/authors/${author.slug}`} className="btn-outline">View public profile</Link>
      </div>
      <div className="card flex flex-wrap items-end gap-3 p-4">
        <div className="flex-1"><label className="text-xs">New book title</label><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
        <div className="w-32"><label className="text-xs">Price (৳)</label><input className="input" type="number" min={0} value={price} onChange={(e) => setPrice(+e.target.value)} /></div>
        <button className="btn" onClick={create} disabled={!title}>Create book</button>
        {err && <p className="w-full text-sm text-red-600">{err}</p>}
      </div>
      <div className="card divide-y">
        {books.map((b) => (
          <Link key={b.id} href={`/dashboard/books/${b.id}`} className="flex items-center justify-between p-4 hover:bg-stone-50">
            <span className="font-medium">{b.title}</span>
            <span className={`rounded px-2 py-0.5 text-xs ${b.status === 'published' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>{b.status} • {b.page_count} pages</span>
          </Link>
        ))}
        {!books.length && <p className="p-4 text-stone-500">No books yet.</p>}
      </div>
    </div>
  );
}

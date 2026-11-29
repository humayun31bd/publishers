'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';

const bdt = (m: number) => (m === 0 ? 'Free' : `৳${m / 100}`);

export default function Admin() {
  const [data, setData] = useState<{ books: any[]; authors: any[] } | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const load = async () => {
    const r = await fetch('/api/admin/books', { cache: 'no-store' });
    if (r.status === 401) { location.href = '/login?next=/admin'; return; }
    if (r.status === 403) return setErr('Admin access only.');
    setData(await r.json());
  };
  useEffect(() => { load(); }, []);

  async function upload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErr(''); setBusy(true);
    const r = await fetch('/api/admin/books', { method: 'POST', body: new FormData(e.currentTarget) });
    const j = await r.json(); setBusy(false);
    if (!r.ok) return setErr(j.error);
    (e.target as HTMLFormElement).reset(); load();
  }
  async function patch(id: string, body: object) {
    const r = await fetch(`/api/admin/books/${id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) setErr((await r.json()).error); load();
  }

  if (err && !data) return <p className="card p-6 text-red-600">{err}</p>;
  if (!data) return <p>Loading…</p>;
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Admin panel</h1>
      <form onSubmit={upload} className="card grid gap-3 p-4 md:grid-cols-6">
        <div className="md:col-span-2"><label className="text-xs">Manuscript (.pdf .docx .txt .md)</label><input className="input" type="file" name="file" accept=".pdf,.docx,.txt,.md" required /></div>
        <div className="md:col-span-2"><label className="text-xs">Title (optional)</label><input className="input" name="title" /></div>
        <div><label className="text-xs">Author</label>
          <select className="input" name="author_id" defaultValue="">
            <option value="">ARGG Publications</option>
            {data.authors.map((a) => <option key={a.id} value={a.id}>{a.pen_name}</option>)}
          </select></div>
        <div><label className="text-xs">Price ৳ (0 = free)</label><input className="input" type="number" min={0} name="price_bdt" defaultValue={0} /></div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="publish" value="1" defaultChecked /> Sign & publish now</label>
        <button className="btn md:col-start-6" disabled={busy}>{busy ? 'Importing…' : 'Add book'}</button>
        {err && <p className="text-sm text-red-600 md:col-span-6">{err}</p>}
      </form>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-stone-50 text-left"><tr><th className="p-3">Title</th><th>Author</th><th>Pages</th><th>Price</th><th>Status</th><th className="p-3">Actions</th></tr></thead>
          <tbody className="divide-y">
            {data.books.map((b) => (
              <tr key={b.id}>
                <td className="p-3 font-medium"><Link href={`/books/${b.slug}`} className="hover:underline">{b.title}</Link></td>
                <td>{b.author}</td><td>{b.page_count}</td><td>{bdt(b.price_minor)}</td>
                <td><span className={`rounded px-2 py-0.5 text-xs ${b.status === 'published' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>{b.status}</span></td>
                <td className="space-x-2 whitespace-nowrap p-3">
                  {b.status !== 'published'
                    ? <button className="btn-outline" onClick={() => patch(b.id, { status: 'published' })}>Publish</button>
                    : <button className="btn-outline" onClick={() => patch(b.id, { status: 'draft' })}>Unpublish</button>}
                  <button className="btn-outline" onClick={() => { const p = prompt('Price in ৳ (0 = free)', String(b.price_minor / 100)); if (p !== null) patch(b.id, { price_bdt: Number(p) }); }}>Price</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

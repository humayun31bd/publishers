'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';

export default function BookEditor() {
  const { id } = useParams<{ id: string }>();
  const [book, setBook] = useState<any>(null);
  const [chapters, setChapters] = useState<any[]>([]);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const load = () => fetch(`/api/author/books/${id}`).then((r) => r.json()).then((j) => { setBook({ ...j.book, price_bdt: j.book.price_minor / 100 }); setChapters(j.chapters); });
  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!book) return <p>Loading…</p>;
  const set = (k: string, v: unknown) => setBook({ ...book, [k]: v });

  async function save() {
    const { title, subtitle, description, language, isbn, cover_url, price_bdt, preview_pages } = book;
    const r = await fetch(`/api/author/books/${id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title, subtitle: subtitle ?? undefined, description: description ?? undefined, language, isbn: isbn ?? undefined, cover_url: cover_url ?? '', price_bdt: +price_bdt, preview_pages: +preview_pages }) });
    setMsg(r.ok ? 'Saved ✓' : (await r.json()).error);
  }
  async function uploadCover(f: File) {
    const fd = new FormData(); fd.append('file', f); fd.append('bucket', 'covers');
    const j = await (await fetch('/api/upload/image', { method: 'POST', body: fd })).json();
    set('cover_url', j.url);
  }
  async function uploadManuscript(f: File) {
    setBusy(true); setMsg('Processing manuscript…');
    const fd = new FormData(); fd.append('file', f);
    const r = await fetch(`/api/author/books/${id}/manuscript`, { method: 'POST', body: fd });
    const j = await r.json(); setBusy(false);
    setMsg(r.ok ? `Imported ${j.chapters.length} chapters, ${j.page_count} pages. Publish to sign.` : j.error);
    load();
  }
  async function publish() {
    setBusy(true);
    const r = await fetch(`/api/author/books/${id}/publish`, { method: 'POST' });
    const j = await r.json(); setBusy(false);
    setMsg(r.ok ? 'Published & digitally signed ✓' : j.error);
    load();
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link href="/dashboard" className="text-sm text-brand">← Studio</Link>
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-semibold">{book.title}</h1>
        <span className="rounded bg-stone-200 px-2 py-0.5 text-xs">{book.status}</span>
        {book.signature && <span className="text-xs text-brand">🔏 signed</span>}
      </div>
      {msg && <div className="rounded bg-brand/10 p-3 text-sm">{msg}</div>}
      <div className="card grid gap-4 p-5 md:grid-cols-2">
        <label className="text-sm">Title<input className="input mt-1" value={book.title} onChange={(e) => set('title', e.target.value)} /></label>
        <label className="text-sm">Subtitle<input className="input mt-1" value={book.subtitle ?? ''} onChange={(e) => set('subtitle', e.target.value)} /></label>
        <label className="text-sm">Price (৳)<input className="input mt-1" type="number" min={0} value={book.price_bdt} onChange={(e) => set('price_bdt', e.target.value)} /></label>
        <label className="text-sm">Free preview pages<input className="input mt-1" type="number" min={0} max={30} value={book.preview_pages} onChange={(e) => set('preview_pages', e.target.value)} /></label>
        <label className="text-sm">Language<select className="input mt-1" value={book.language} onChange={(e) => set('language', e.target.value)}><option value="bn">Bangla</option><option value="en">English</option></select></label>
        <label className="text-sm">ISBN<input className="input mt-1" value={book.isbn ?? ''} onChange={(e) => set('isbn', e.target.value)} /></label>
        <label className="text-sm md:col-span-2">Description<textarea className="input mt-1 min-h-28" value={book.description ?? ''} onChange={(e) => set('description', e.target.value)} /></label>
        <label className="text-sm">Cover image<input type="file" accept="image/*" className="mt-1 block" onChange={(e) => e.target.files?.[0] && uploadCover(e.target.files[0])} /></label>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {book.cover_url && <img src={book.cover_url} alt="" className="h-32 rounded" />}
        <div className="md:col-span-2"><button className="btn" onClick={save}>Save details</button></div>
      </div>
      <div className="card space-y-3 p-5">
        <h2 className="font-semibold">Manuscript</h2>
        <p className="text-sm text-stone-600">Upload .docx, .txt or .md. Chapters are detected from headings like “Chapter 1”, “অধ্যায় ১” or “# Title”.</p>
        <input type="file" accept=".docx,.txt,.md" disabled={busy} onChange={(e) => e.target.files?.[0] && uploadManuscript(e.target.files[0])} />
        <div className="divide-y text-sm">
          {chapters.map((c) => <div key={c.id} className="flex justify-between py-2"><span>{c.position}. {c.title}</span><span className="text-stone-500">{c.page_count} p {c.signed && '🔏'}</span></div>)}
        </div>
      </div>
      <div className="flex flex-wrap gap-3">
        <button className="btn" onClick={publish} disabled={busy || !chapters.length}>{book.status === 'published' ? 'Re-sign & republish' : 'Sign & publish'}</button>
        {book.status === 'published' && <Link className="btn-outline" href={`/dashboard/books/${id}/qr`}>QR codes</Link>}
        {book.status === 'published' && <Link className="btn-outline" href={`/books/${book.slug}`}>View live</Link>}
      </div>
    </div>
  );
}

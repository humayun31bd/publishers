'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api, bdt, STATUS_STYLE, useAdmin, useCan } from '../../_lib';

type Opt = { id: string; label: string };
type Chapter = { id: string; position: number; title: string; page_count: number; signed: boolean; excerpt: string };
type Book = Record<string, any> & { id: string; title: string; status: string; price_minor: number; page_count: number; signature: string | null; content_hash: string | null; slug: string };

const LANGS = [['bn', 'বাংলা (Bangla)'], ['en', 'English'], ['ar', 'العربية (Arabic)'], ['hi', 'हिन्दी (Hindi)']];

/** Book publish workflow: 1 Details → 2 Content → 3 Review, sign & publish. Used for /new and /[id]. */
export default function BookEditor({ bookId, initialStep = 1 }: { bookId: string | null; initialStep?: number }) {
  const router = useRouter();
  const can = useCan();
  const { user } = useAdmin();
  const [book, setBook] = useState<Book | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [authors, setAuthors] = useState<Opt[]>([]);
  const [publishers, setPublishers] = useState<Opt[]>([]);
  const [step, setStep] = useState(initialStep);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<Record<string, any>>({ title: '', subtitle: '', description: '', language: 'bn', isbn: '', cover_url: '', price_bdt: 0, print_price_bdt: '', preview_pages: 2, author_id: '', publisher_id: user.publisher_id ?? '' });
  const [manual, setManual] = useState<{ title: string; body: string }[]>([{ title: 'Chapter 1', body: '' }]);
  const [qr, setQr] = useState<any>(null);
  const readOnly = !can('books', bookId ? 'update' : 'create');

  const load = async () => {
    if (!bookId) return;
    const r = await api<{ book: Book; chapters: Chapter[] }>(`/api/admin/books/${bookId}`);
    setBook(r.book); setChapters(r.chapters);
    setForm({ title: r.book.title, subtitle: r.book.subtitle ?? '', description: r.book.description ?? '', language: r.book.language, isbn: r.book.isbn ?? '', cover_url: r.book.cover_url ?? '', price_bdt: r.book.price_minor / 100, print_price_bdt: r.book.print_price_minor == null ? '' : r.book.print_price_minor / 100, preview_pages: r.book.preview_pages, author_id: r.book.author_id, publisher_id: r.book.publisher_id ?? '' });
  };
  useEffect(() => {
    load().catch((e) => setMsg({ ok: false, text: e.message }));
    api<{ authors: any[] }>('/api/admin/authors').then((r) => setAuthors(r.authors.map((a) => ({ id: a.id, label: a.pen_name })))).catch(() => {});
    api<{ publishers: any[] }>('/api/admin/publishers').then((r) => setPublishers(r.publishers.map((p) => ({ id: p.id, label: p.name })))).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookId]);
  const set = (k: string, v: any) => setForm((f) => ({ ...f, [k]: v }));
  const run = async (fn: () => Promise<string | void>) => {
    setBusy(true); setMsg(null);
    try { const t = await fn(); if (t) setMsg({ ok: true, text: t }); } catch (e) { setMsg({ ok: false, text: (e as Error).message }); } finally { setBusy(false); }
  };

  async function saveDetails(e: React.FormEvent) {
    e.preventDefault();
    await run(async () => {
      const body = { ...form, price_bdt: Number(form.price_bdt), preview_pages: Number(form.preview_pages), publisher_id: form.publisher_id || null, isbn: form.isbn || null, cover_url: form.cover_url || null };
      if (!bookId) {
        const r = await api<{ book: Book }>('/api/admin/books', { method: 'POST', json: body });
        router.push(`/admin/books/${r.book.id}?step=2`);
        return 'Book created';
      }
      await api(`/api/admin/books/${bookId}`, { method: 'PATCH', json: body });
      await load(); setStep(2);
      return 'Details saved';
    });
  }
  async function quickAuthor() {
    const name = prompt('New author pen name'); if (!name) return;
    await run(async () => { const r = await api<{ author: any }>('/api/admin/authors', { method: 'POST', json: { pen_name: name } }); setAuthors((a) => [...a, { id: r.author.id, label: name }]); set('author_id', r.author.id); return `Author "${name}" added`; });
  }
  async function upload(file: File) {
    await run(async () => {
      const fd = new FormData(); fd.append('file', file);
      const r = await api<{ chapters: any[]; page_count: number }>(`/api/admin/books/${bookId}/publish`, { method: 'POST', body: fd });
      await load();
      return `Imported ${r.chapters.length} chapter(s), ${r.page_count} pages from ${file.name}`;
    });
  }
  async function saveManual() {
    await run(async () => {
      const chs = manual.filter((c) => c.title.trim() && c.body.trim());
      if (!chs.length) throw new Error('Write at least one chapter');
      const r = await api<{ page_count: number }>(`/api/admin/books/${bookId}/publish`, { method: 'POST', json: { action: 'chapters', chapters: chs } });
      await load();
      return `Saved ${chs.length} chapter(s), ${r.page_count} pages`;
    });
  }
  async function workflow(action: 'publish' | 'unpublish' | 'review') {
    if (action === 'publish' && !confirm('Sign and publish this book? It becomes visible to readers.')) return;
    await run(async () => {
      const r = await api<any>(`/api/admin/books/${bookId}/publish`, { method: 'POST', json: { action } });
      if (r.qr) setQr(r.qr);
      await load();
      return action === 'publish' ? 'Published and digitally signed ✓' : action === 'review' ? 'Sent for review' : 'Unpublished (back to draft)';
    });
  }

  const steps = [['1', 'Details'], ['2', 'Content'], ['3', 'Review & publish']];
  const free = Number(form.price_bdt) === 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/admin/books" className="text-sm text-stone-500 hover:underline">← Books</Link>
        <h1 className="text-2xl font-semibold">{bookId ? book?.title ?? 'Loading…' : 'Publish a new book'}</h1>
        {book && <span className={`badge ${STATUS_STYLE[book.status]}`}>{book.status}</span>}
        {book?.status === 'published' && <a className="btn-outline btn-sm ml-auto" target="_blank" href={`/books/${book.slug}`}>View live ↗</a>}
      </div>

      <ol className="flex gap-2 text-sm">
        {steps.map(([n, l]) => {
          const k = Number(n);
          const enabled = k === 1 || !!bookId;
          return (
            <li key={n} className="flex-1">
              <button disabled={!enabled} onClick={() => setStep(k)} className={`w-full rounded-lg border px-3 py-2 text-left ${step === k ? 'border-brand bg-brand text-white' : 'bg-white hover:bg-stone-50'} disabled:opacity-40`}>
                <span className="font-semibold">{n}.</span> {l}
              </button>
            </li>
          );
        })}
      </ol>

      {msg && <p role="status" className={`rounded-lg p-3 text-sm ${msg.ok ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300'}`}>{msg.text}</p>}

      {step === 1 && (
        <form onSubmit={saveDetails} className="card grid gap-4 p-5 sm:grid-cols-2">
          <div className="sm:col-span-2"><label className="label">Title *</label><input className="input" required value={form.title} onChange={(e) => set('title', e.target.value)} disabled={readOnly} /></div>
          <div className="sm:col-span-2"><label className="label">Subtitle</label><input className="input" value={form.subtitle} onChange={(e) => set('subtitle', e.target.value)} disabled={readOnly} /></div>
          <div>
            <label className="label">Author *</label>
            <div className="flex gap-2">
              <select className="input" required value={form.author_id} onChange={(e) => set('author_id', e.target.value)} disabled={readOnly}>
                <option value="">Select author…</option>
                {authors.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
              </select>
              {can('authors', 'create') && <button type="button" className="btn-outline btn-sm" onClick={quickAuthor} title="Add author">+</button>}
            </div>
          </div>
          <div>
            <label className="label">Publisher</label>
            <select className="input" value={form.publisher_id} onChange={(e) => set('publisher_id', e.target.value)} disabled={readOnly || user.role === 'publisher'}>
              <option value="">None</option>
              {publishers.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
          </div>
          <div><label className="label">Language</label>
            <select className="input" value={form.language} onChange={(e) => set('language', e.target.value)} disabled={readOnly}>{LANGS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
          <div><label className="label">ISBN</label><input className="input" value={form.isbn} onChange={(e) => set('isbn', e.target.value)} disabled={readOnly} /></div>
          <div>
            <label className="label">eBook price (৳)</label>
            <div className="flex items-center gap-2">
              <input className="input" type="number" min={0} step="any" value={form.price_bdt} onChange={(e) => set('price_bdt', e.target.value)} disabled={readOnly} />
              <label className="flex shrink-0 items-center gap-1 text-sm"><input type="checkbox" checked={free} onChange={(e) => set('price_bdt', e.target.checked ? 0 : 150)} disabled={readOnly} /> Free</label>
            </div>
            <p className="mt-1 text-xs text-stone-500">{free ? 'Free: anyone can read the whole book, no login needed.' : 'Paid: readers must buy to read beyond the preview.'}</p>
            <label className="label mt-2">Printed copy price (৳)</label>
            <input className="input" type="number" min={0} step="any" placeholder="Same as eBook price" value={form.print_price_bdt ?? ''} onChange={(e) => set('print_price_bdt', e.target.value)} disabled={readOnly} />
            <p className="mt-1 text-xs text-stone-500">Used for print / pre-orders. Leave empty to use the eBook price.</p>
          </div>
          <div><label className="label">Free preview pages</label><input className="input" type="number" min={0} max={50} value={form.preview_pages} onChange={(e) => set('preview_pages', e.target.value)} disabled={readOnly || free} /></div>
          <div className="sm:col-span-2"><label className="label">Cover image URL</label><input className="input" placeholder="/files/covers/... or https://..." value={form.cover_url} onChange={(e) => set('cover_url', e.target.value)} disabled={readOnly} /></div>
          <div className="sm:col-span-2"><label className="label">Description</label><textarea className="input min-h-28" value={form.description} onChange={(e) => set('description', e.target.value)} disabled={readOnly} /></div>
          {!readOnly && <div className="sm:col-span-2"><button className="btn" disabled={busy}>{busy ? 'Saving…' : bookId ? 'Save & continue →' : 'Create & add content →'}</button></div>}
        </form>
      )}

      {step === 2 && bookId && (
        <div className="space-y-4">
          <div className="card space-y-3 p-5">
            <h2 className="font-semibold">Upload manuscript</h2>
            <p className="text-sm text-stone-500">PDF, Word (.docx), .txt or .md, max 20 MB. Chapters are detected from headings like “Chapter 1” / “অধ্যায় ১”. Uploading replaces existing content and returns the book to draft.</p>
            <label className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center hover:border-brand ${busy ? 'opacity-50' : ''}`}
              onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) upload(f); }}>
              <span className="text-3xl">📄</span>
              <span className="mt-2 text-sm">{busy ? 'Importing…' : 'Drop a file here or click to choose'}</span>
              <input type="file" className="hidden" accept=".pdf,.docx,.txt,.md" disabled={busy || readOnly} onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ''; }} />
            </label>
          </div>
          <details className="card p-5">
            <summary className="cursor-pointer font-semibold">…or write chapters manually</summary>
            <div className="mt-4 space-y-4">
              {manual.map((c, i) => (
                <div key={i} className="space-y-2 rounded-lg border p-3">
                  <div className="flex gap-2">
                    <input className="input" value={c.title} placeholder="Chapter title" onChange={(e) => setManual((m) => m.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
                    {manual.length > 1 && <button className="btn-danger btn-sm" onClick={() => setManual((m) => m.filter((_, j) => j !== i))}>Remove</button>}
                  </div>
                  <textarea className="input min-h-40 font-serif" value={c.body} placeholder="Chapter text…" onChange={(e) => setManual((m) => m.map((x, j) => (j === i ? { ...x, body: e.target.value } : x)))} />
                </div>
              ))}
              <div className="flex gap-2">
                <button className="btn-outline" onClick={() => setManual((m) => [...m, { title: `Chapter ${m.length + 1}`, body: '' }])}>+ Add chapter</button>
                <button className="btn" disabled={busy} onClick={saveManual}>Save chapters</button>
              </div>
            </div>
          </details>
          <ChapterTable chapters={chapters} />
          <div className="flex justify-between"><button className="btn-outline" onClick={() => setStep(1)}>← Details</button><button className="btn" disabled={!chapters.length} onClick={() => setStep(3)}>Review →</button></div>
        </div>
      )}

      {step === 3 && book && (
        <div className="space-y-4">
          <div className="card grid gap-4 p-5 sm:grid-cols-2">
            <Check ok={!!book.title} label="Title" value={book.title} />
            <Check ok={!!book.author_id} label="Author" value={book.author} />
            <Check ok label="Publisher" value={book.publisher ?? 'None'} />
            <Check ok label="Price" value={bdt(book.price_minor) + (book.price_minor === 0 ? ' (public, no login)' : ` · ${book.preview_pages} preview pages`)} />
            <Check ok={chapters.length > 0} label="Content" value={`${chapters.length} chapters, ${book.page_count} pages`} />
            <Check ok={!!book.description} warn label="Description" value={book.description ? 'Provided' : 'Missing (recommended)'} />
            <Check ok={!!book.cover_url} warn label="Cover" value={book.cover_url ? 'Provided' : 'Missing (recommended)'} />
            <Check ok={!!book.signature} warn label="Digital signature" value={book.signature ? `Signed · ${String(book.content_hash).slice(0, 16)}…` : 'Will be signed on publish (Ed25519)'} />
          </div>
          <ChapterTable chapters={chapters} />
          <div className="card flex flex-wrap items-center gap-3 p-5">
            {book.status !== 'published' && can('books', 'publish') && <button className="btn" disabled={busy || !chapters.length} onClick={() => workflow('publish')}>🔏 Sign & publish</button>}
            {book.status === 'published' && can('books', 'publish') && <button className="btn" disabled={busy} onClick={() => workflow('publish')}>🔏 Re-sign</button>}
            {book.status === 'draft' && can('books', 'update') && <button className="btn-outline" disabled={busy} onClick={() => workflow('review')}>Send for review</button>}
            {book.status === 'published' && can('books', 'publish') && <button className="btn-outline" disabled={busy} onClick={() => workflow('unpublish')}>Unpublish</button>}
            {!can('books', 'publish') && <p className="text-sm text-stone-500">You can prepare the book; an editor or admin publishes it.</p>}
            <Link href={`/dashboard/books/${book.id}/qr`} className="btn-outline ml-auto" target="_blank">QR codes</Link>
          </div>
          {qr && <p className="text-sm text-stone-500">Book QR → <a className="underline" href={qr.book} target="_blank">{qr.book}</a> · {qr.chapters.length} chapter QR codes generated.</p>}
        </div>
      )}
    </div>
  );
}

function Check({ ok, warn, label, value }: { ok: boolean; warn?: boolean; label: string; value: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className={ok ? 'text-emerald-600' : warn ? 'text-amber-500' : 'text-red-600'}>{ok ? '✓' : warn ? '!' : '✗'}</span>
      <div><div className="text-xs text-stone-500">{label}</div><div className="text-sm">{value}</div></div>
    </div>
  );
}

function ChapterTable({ chapters }: { chapters: Chapter[] }) {
  if (!chapters.length) return <p className="card p-5 text-sm text-stone-500">No content yet.</p>;
  return (
    <div className="card overflow-x-auto">
      <table className="table w-full text-sm">
        <thead className="border-b bg-stone-50"><tr><th>#</th><th>Chapter</th><th>Pages</th><th>Signed</th><th>Excerpt</th></tr></thead>
        <tbody className="divide-y">
          {chapters.map((c) => (
            <tr key={c.id}><td>{c.position}</td><td className="font-medium">{c.title}</td><td>{c.page_count}</td><td>{c.signed ? '🔏' : '—'}</td><td className="max-w-md truncate text-xs text-stone-500">{c.excerpt}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

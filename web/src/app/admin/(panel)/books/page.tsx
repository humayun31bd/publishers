'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { api, bdt, STATUS_STYLE, useCan, useLoad } from '../../_lib';

type Book = { id: string; slug: string; title: string; status: string; price_minor: number; page_count: number; signed: boolean; author: string; publisher: string | null; updated_at: string };

function BooksList() {
  const can = useCan();
  const sp = useSearchParams();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState(sp.get('status') ?? '');
  const [offset, setOffset] = useState(0);
  const qs = new URLSearchParams({
    ...(search && { q: search }), ...(status && { status }), offset: String(offset), limit: '25',
    ...(sp.get('author_id') && { author_id: sp.get('author_id')! }), ...(sp.get('publisher_id') && { publisher_id: sp.get('publisher_id')! }),
  });
  const { data, error, reload } = useLoad<{ books: Book[]; total: number; limit: number }>(`/api/admin/books?${qs}`);
  const [busy, setBusy] = useState('');

  async function act(id: string, action: 'publish' | 'unpublish') {
    setBusy(id);
    try { await api(`/api/admin/books/${id}/publish`, { method: 'POST', json: { action } }); reload(); } catch (e) { alert((e as Error).message); } finally { setBusy(''); }
  }
  async function del(b: Book) {
    if (!confirm(`Delete "${b.title}"? Books with sales are archived instead.`)) return;
    try { const r = await api<{ note?: string }>(`/api/admin/books/${b.id}`, { method: 'DELETE' }); if (r.note) alert(r.note); reload(); } catch (e) { alert((e as Error).message); }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold">Books</h1>
        <span className="text-sm text-stone-500">{data?.total ?? '…'} total</span>
        <div className="ml-auto flex flex-wrap gap-2">
          <input className="input w-48" type="search" placeholder="Search title or author…" value={search} onChange={(e) => { setSearch(e.target.value); setOffset(0); }} />
          <select className="input w-36" value={status} onChange={(e) => { setStatus(e.target.value); setOffset(0); }}>
            <option value="">All statuses</option>
            {['draft', 'review', 'published', 'archived'].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          {can('books', 'create') && <Link className="btn" href="/admin/books/new">+ New book</Link>}
        </div>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="card overflow-x-auto">
        <table className="table w-full text-sm">
          <thead className="border-b bg-stone-50"><tr><th>Title</th><th>Author</th><th>Publisher</th><th>Pages</th><th>Price</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
          <tbody className="divide-y">
            {data?.books.map((b) => (
              <tr key={b.id}>
                <td className="max-w-xs"><Link href={`/admin/books/${b.id}`} className="font-medium hover:underline">{b.title}</Link></td>
                <td>{b.author}</td>
                <td>{b.publisher ?? '—'}</td>
                <td>{b.page_count}</td>
                <td>{bdt(b.price_minor)}</td>
                <td><span className={`badge ${STATUS_STYLE[b.status]}`}>{b.status}</span>{b.signed && <span className="ml-1" title="Digitally signed">🔏</span>}</td>
                <td className="whitespace-nowrap text-right">
                  <span className="inline-flex gap-2">
                    <Link className="btn-outline btn-sm" href={`/admin/books/${b.id}`}>Manage</Link>
                    {can('books', 'publish') && (b.status === 'published'
                      ? <button className="btn-outline btn-sm" disabled={busy === b.id} onClick={() => act(b.id, 'unpublish')}>Unpublish</button>
                      : <button className="btn btn-sm" disabled={busy === b.id || !b.page_count} title={!b.page_count ? 'Add content first' : ''} onClick={() => act(b.id, 'publish')}>Publish</button>)}
                    {can('books', 'delete') && <button className="btn-danger btn-sm" onClick={() => del(b)}>Delete</button>}
                  </span>
                </td>
              </tr>
            ))}
            {data && !data.books.length && <tr><td colSpan={7} className="py-8 text-center text-stone-500">No books found.</td></tr>}
            {!data && <tr><td colSpan={7} className="py-8 text-center text-stone-500">Loading…</td></tr>}
          </tbody>
        </table>
      </div>
      {data && data.total > data.limit && (
        <div className="flex items-center justify-end gap-2 text-sm">
          <button className="btn-outline btn-sm" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - data.limit))}>← Prev</button>
          <span>{offset + 1}–{Math.min(offset + data.limit, data.total)} of {data.total}</span>
          <button className="btn-outline btn-sm" disabled={offset + data.limit >= data.total} onClick={() => setOffset(offset + data.limit)}>Next →</button>
        </div>
      )}
    </div>
  );
}

export default function BooksAdmin() {
  return <Suspense fallback={<p>Loading…</p>}><BooksList /></Suspense>;
}

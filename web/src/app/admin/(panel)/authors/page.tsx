'use client';
import Link from 'next/link';
import { useState } from 'react';
import { api, useCan, useLoad } from '../../_lib';
import { CrudPage, type Field } from '../../_crud';

type Author = { id: string; slug: string; pen_name: string; full_name: string | null; email: string | null; verified: boolean; books: number; user_email: string | null };

const FIELDS: Field[] = [
  { name: 'pen_name', label: 'Pen name', required: true },
  { name: 'full_name', label: 'Full name' },
  { name: 'email', label: 'Email', type: 'email' },
  { name: 'phone', label: 'Phone' },
  { name: 'website', label: 'Website', type: 'url' },
  { name: 'nationality', label: 'Nationality' },
  { name: 'location', label: 'Location' },
  { name: 'photo_url', label: 'Photo URL' },
  { name: 'bio', label: 'Short bio', type: 'textarea' },
  { name: 'biography_long', label: 'Full biography', type: 'textarea' },
  { name: 'verified', label: 'Verified author ✓', type: 'checkbox' },
];

export default function AuthorsAdmin() {
  const can = useCan();
  const [search, setSearch] = useState('');
  const { data, error, reload } = useLoad<{ authors: Author[] }>(`/api/admin/authors${search ? `?q=${encodeURIComponent(search)}` : ''}`);
  return (
    <CrudPage<Author>
      title="Authors"
      rows={data?.authors}
      error={error}
      search={search} setSearch={setSearch}
      columns={[
        { label: 'Pen name', render: (a) => <span className="font-medium">{a.pen_name}{a.verified && <span className="ml-1 text-emerald-600" title="Verified">✓</span>}</span> },
        { label: 'Full name', render: (a) => a.full_name ?? '—' },
        { label: 'Email', render: (a) => a.email ?? a.user_email ?? '—' },
        { label: 'Books', render: (a) => <Link className="hover:underline" href={`/admin/books?author_id=${a.id}`}>{a.books}</Link> },
      ]}
      fields={() => FIELDS}
      canCreate={can('authors', 'create')} canEdit={can('authors', 'update')} canDelete={can('authors', 'delete')}
      onCreate={async (d) => { await api('/api/admin/authors', { method: 'POST', json: d }); reload(); }}
      onUpdate={async (id, d) => { await api(`/api/admin/authors/${id}`, { method: 'PATCH', json: d }); reload(); }}
      onDelete={async (id) => { await api(`/api/admin/authors/${id}`, { method: 'DELETE' }); reload(); }}
      extraActions={(a) => <a className="btn-outline btn-sm" href={`/authors/${a.slug}`} target="_blank">View</a>}
    />
  );
}

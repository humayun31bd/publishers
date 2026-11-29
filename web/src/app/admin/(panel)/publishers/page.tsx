'use client';
import Link from 'next/link';
import { useState } from 'react';
import { api, useCan, useLoad } from '../../_lib';
import { CrudPage, type Field } from '../../_crud';

type Publisher = { id: string; slug: string; name: string; email: string | null; phone: string | null; website: string | null; address: string | null; description: string | null; logo_url: string | null; verified: boolean; books: number; members: number };

export default function PublishersAdmin() {
  const can = useCan();
  const [search, setSearch] = useState('');
  const { data, error, reload } = useLoad<{ publishers: Publisher[] }>(`/api/admin/publishers${search ? `?q=${encodeURIComponent(search)}` : ''}`);
  const canVerify = can('publishers', 'delete'); // only full admins verify publishers
  const fields: Field[] = [
    { name: 'name', label: 'Publisher name', required: true, span: 2 },
    { name: 'email', label: 'Email', type: 'email' },
    { name: 'phone', label: 'Phone' },
    { name: 'website', label: 'Website', type: 'url' },
    { name: 'logo_url', label: 'Logo URL' },
    { name: 'address', label: 'Address', span: 2 },
    { name: 'description', label: 'Description', type: 'textarea' },
    ...(canVerify ? [{ name: 'verified', label: 'Verified publisher ✓', type: 'checkbox' } as Field] : []),
  ];
  return (
    <CrudPage<Publisher>
      title="Publishers"
      rows={data?.publishers}
      error={error}
      search={search} setSearch={setSearch}
      columns={[
        { label: 'Name', render: (p) => <span className="font-medium">{p.name}{p.verified && <span className="ml-1 text-emerald-600" title="Verified">✓</span>}</span> },
        { label: 'Contact', render: (p) => <span className="text-xs">{p.email ?? '—'}<br />{p.phone}</span> },
        { label: 'Books', render: (p) => <Link className="hover:underline" href={`/admin/books?publisher_id=${p.id}`}>{p.books}</Link> },
        { label: 'Members', render: (p) => p.members },
      ]}
      fields={() => fields}
      canCreate={can('publishers', 'create')} canEdit={can('publishers', 'update')} canDelete={can('publishers', 'delete')}
      onCreate={async (d) => { await api('/api/admin/publishers', { method: 'POST', json: d }); reload(); }}
      onUpdate={async (id, d) => { await api(`/api/admin/publishers/${id}`, { method: 'PATCH', json: d }); reload(); }}
      onDelete={async (id) => { await api(`/api/admin/publishers/${id}`, { method: 'DELETE' }); reload(); }}
    />
  );
}

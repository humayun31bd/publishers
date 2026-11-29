'use client';
import { useState } from 'react';
import { api, useAdmin, useCan, useLoad } from '../../_lib';
import { CrudPage, type Field } from '../../_crud';

type User = { id: string; email: string; full_name: string | null; phone: string | null; role: string; active: boolean; publisher_id: string | null; publisher: string | null; last_login_at: string | null; created_at: string };

const ROLE_STYLE: Record<string, string> = {
  admin: 'bg-red-100 text-red-800', editor: 'bg-sky-100 text-sky-800', publisher: 'bg-amber-100 text-amber-800', author: 'bg-emerald-100 text-emerald-800', reader: 'bg-stone-200 text-stone-700',
};
const ROLE_HELP = 'admin: everything · editor: all content, no users · publisher: own publisher\'s books only · author/reader: no admin access';

export default function UsersAdmin() {
  const can = useCan();
  const { user: me } = useAdmin();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const qs = new URLSearchParams({ ...(search && { q: search }), ...(role && { role }) }).toString();
  const { data, error, reload } = useLoad<{ users: User[]; roles: string[] }>(`/api/admin/users${qs ? `?${qs}` : ''}`);
  const pubs = useLoad<{ publishers: { id: string; name: string }[] }>('/api/admin/publishers');
  const roles = data?.roles ?? ['reader', 'author', 'publisher', 'editor', 'admin'];

  const fields = (editing: User | null): Field[] => [
    { name: 'email', label: 'Email', type: 'email', required: true },
    { name: 'full_name', label: 'Full name' },
    { name: 'password', label: editing ? 'New password (leave blank to keep)' : 'Password (min 8)', type: 'password', required: !editing },
    { name: 'phone', label: 'Phone' },
    { name: 'role', label: 'Role', type: 'select', required: true, options: roles.map((r) => ({ value: r, label: r })), help: ROLE_HELP, span: 2 },
    { name: 'publisher_id', label: 'Publisher (required for publisher role)', type: 'select', options: (pubs.data?.publishers ?? []).map((p) => ({ value: p.id, label: p.name })), span: 2 },
    { name: 'active', label: 'Active (can sign in)', type: 'checkbox' },
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2 text-xs">
        {['', ...roles].map((r) => (
          <button key={r || 'all'} className={`badge cursor-pointer ${role === r ? 'bg-brand text-white' : 'bg-stone-100'}`} onClick={() => setRole(r)}>{r || 'all roles'}</button>
        ))}
      </div>
      <CrudPage<User>
        title="Users"
        rows={data?.users}
        error={error}
        search={search} setSearch={setSearch}
        columns={[
          { label: 'User', render: (u) => <span><span className="font-medium">{u.full_name || '—'}</span><br /><span className="text-xs text-stone-500">{u.email}</span></span> },
          { label: 'Role', render: (u) => <span className={`badge capitalize ${ROLE_STYLE[u.role]}`}>{u.role}</span> },
          { label: 'Publisher', render: (u) => u.publisher ?? '—' },
          { label: 'Status', render: (u) => (u.active ? <span className="text-emerald-600">Active</span> : <span className="text-red-600">Disabled</span>) },
          { label: 'Last login', render: (u) => <span className="text-xs">{u.last_login_at ? new Date(u.last_login_at).toLocaleString() : 'never'}</span> },
        ]}
        fields={fields}
        canCreate={can('users', 'create')} canEdit={can('users', 'update')} canDelete={can('users', 'delete')}
        onCreate={async (d) => { await api('/api/admin/users', { method: 'POST', json: { active: true, ...d } }); reload(); }}
        onUpdate={async (id, d) => { await api(`/api/admin/users/${id}`, { method: 'PATCH', json: d }); reload(); }}
        onDelete={async (id) => {
          if (id === me.id) throw new Error('You cannot delete your own account');
          const r = await api<{ note?: string }>(`/api/admin/users/${id}`, { method: 'DELETE' }); reload(); return r.note;
        }}
      />
    </div>
  );
}

'use client';
import { useState } from 'react';

export type Field = {
  name: string;
  label: string;
  type?: 'text' | 'email' | 'password' | 'number' | 'textarea' | 'select' | 'checkbox' | 'url';
  options?: { value: string; label: string }[];
  required?: boolean;
  placeholder?: string;
  span?: 1 | 2;
  help?: string;
};

/** Generic create/edit form. Empty strings become null; numbers coerced; untouched password omitted. */
export function EntityForm({ fields, initial = {}, submitLabel = 'Save', onSubmit, onCancel }: {
  fields: Field[];
  initial?: Record<string, any>;
  submitLabel?: string;
  onSubmit: (data: Record<string, any>) => Promise<void>;
  onCancel?: () => void;
}) {
  const [v, setV] = useState<Record<string, any>>(() => Object.fromEntries(fields.map((f) => [f.name, initial[f.name] ?? (f.type === 'checkbox' ? false : '')])));
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: string, x: any) => setV((o) => ({ ...o, [k]: x }));

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr(''); setBusy(true);
    const out: Record<string, any> = {};
    for (const f of fields) {
      let x = v[f.name];
      if (f.type === 'password' && !x) continue;
      if (f.type === 'number') x = x === '' ? undefined : Number(x);
      else if (f.type !== 'checkbox' && x === '') x = null;
      if (x !== undefined) out[f.name] = x;
    }
    try { await onSubmit(out); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      {fields.map((f) => (
        <div key={f.name} className={f.span === 2 || f.type === 'textarea' ? 'sm:col-span-2' : ''}>
          {f.type === 'checkbox' ? (
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!v[f.name]} onChange={(e) => set(f.name, e.target.checked)} /> {f.label}</label>
          ) : (
            <>
              <label className="label" htmlFor={`f-${f.name}`}>{f.label}{f.required && ' *'}</label>
              {f.type === 'textarea' ? (
                <textarea id={`f-${f.name}`} className="input min-h-24" required={f.required} placeholder={f.placeholder} value={v[f.name] ?? ''} onChange={(e) => set(f.name, e.target.value)} />
              ) : f.type === 'select' ? (
                <select id={`f-${f.name}`} className="input" required={f.required} value={v[f.name] ?? ''} onChange={(e) => set(f.name, e.target.value)}>
                  {!f.required && <option value="">None</option>}
                  {f.required && !v[f.name] && <option value="">Select…</option>}
                  {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              ) : (
                <input id={`f-${f.name}`} className="input" type={f.type ?? 'text'} required={f.required} placeholder={f.placeholder} min={f.type === 'number' ? 0 : undefined} step={f.type === 'number' ? 'any' : undefined} value={v[f.name] ?? ''} onChange={(e) => set(f.name, e.target.value)} />
              )}
            </>
          )}
          {f.help && <p className="mt-1 text-xs text-stone-500">{f.help}</p>}
        </div>
      ))}
      {err && <p role="alert" className="text-sm text-red-600 sm:col-span-2">{err}</p>}
      <div className="flex gap-2 sm:col-span-2">
        <button className="btn" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button>
        {onCancel && <button type="button" className="btn-outline" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4 pt-16" onClick={onClose}>
      <div className="card w-full max-w-2xl p-6" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <div className="mb-4 flex items-center"><h2 className="text-lg font-semibold">{title}</h2><button className="ml-auto text-xl text-stone-500" aria-label="Close" onClick={onClose}>×</button></div>
        {children}
      </div>
    </div>
  );
}

/** Generic list page: search box, table, create/edit modal, delete with confirm. */
export function CrudPage<T extends { id: string }>({ title, rows, columns, fields, canCreate, canEdit, canDelete, onCreate, onUpdate, onDelete, search, setSearch, error, extraActions }: {
  title: string;
  rows: T[] | undefined;
  columns: { label: string; render: (r: T) => React.ReactNode }[];
  fields: (editing: T | null) => Field[];
  canCreate: boolean; canEdit: boolean; canDelete: boolean;
  onCreate: (d: Record<string, any>) => Promise<void>;
  onUpdate: (id: string, d: Record<string, any>) => Promise<void>;
  onDelete: (id: string) => Promise<string | void>;
  search: string; setSearch: (s: string) => void;
  error?: string;
  extraActions?: (r: T) => React.ReactNode;
}) {
  const [editing, setEditing] = useState<T | null | 'new'>(null);
  const [msg, setMsg] = useState('');
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold">{title}</h1>
        <input className="input ml-auto max-w-xs" type="search" placeholder="Search…" value={search} onChange={(e) => setSearch(e.target.value)} />
        {canCreate && <button className="btn" onClick={() => setEditing('new')}>+ New</button>}
      </div>
      {(error || msg) && <p className={`text-sm ${error ? 'text-red-600' : 'text-emerald-700'}`}>{error || msg}</p>}
      <div className="card overflow-x-auto">
        <table className="table w-full text-sm">
          <thead className="border-b bg-stone-50"><tr>{columns.map((c) => <th key={c.label}>{c.label}</th>)}<th className="text-right">Actions</th></tr></thead>
          <tbody className="divide-y">
            {rows?.map((r) => (
              <tr key={r.id}>
                {columns.map((c) => <td key={c.label}>{c.render(r)}</td>)}
                <td className="whitespace-nowrap text-right">
                  <span className="inline-flex gap-2">
                    {extraActions?.(r)}
                    {canEdit && <button className="btn-outline btn-sm" onClick={() => setEditing(r)}>Edit</button>}
                    {canDelete && <button className="btn-danger btn-sm" onClick={async () => {
                      if (!confirm('Delete this item? This cannot be undone.')) return;
                      try { const note = await onDelete(r.id); setMsg(note || 'Deleted'); } catch (e) { setMsg(''); alert((e as Error).message); }
                    }}>Delete</button>}
                  </span>
                </td>
              </tr>
            ))}
            {rows && !rows.length && <tr><td colSpan={columns.length + 1} className="py-8 text-center text-stone-500">Nothing found.</td></tr>}
            {!rows && <tr><td colSpan={columns.length + 1} className="py-8 text-center text-stone-500">Loading…</td></tr>}
          </tbody>
        </table>
      </div>
      {editing && (
        <Modal title={editing === 'new' ? `New ${title.replace(/s$/, '').toLowerCase()}` : 'Edit'} onClose={() => setEditing(null)}>
          <EntityForm
            fields={fields(editing === 'new' ? null : editing)}
            initial={editing === 'new' ? {} : (editing as any)}
            submitLabel={editing === 'new' ? 'Create' : 'Save changes'}
            onCancel={() => setEditing(null)}
            onSubmit={async (d) => {
              if (editing === 'new') await onCreate(d); else await onUpdate((editing as T).id, d);
              setEditing(null); setMsg('Saved');
            }}
          />
        </Modal>
      )}
    </div>
  );
}

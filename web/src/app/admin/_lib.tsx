'use client';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';

export type AdminMe = {
  user: { id: string; email: string; role: string; full_name?: string | null; publisher_id?: string | null; publisher_name?: string | null };
  permissions: Record<string, string[]>;
};

const Ctx = createContext<AdminMe | null>(null);
export const AdminProvider = Ctx.Provider;
export function useAdmin() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAdmin outside AdminProvider');
  return v;
}
/** RBAC check on the client (UI only; the API enforces the real rules). */
export function useCan() {
  const { permissions } = useAdmin();
  return (res: string, act: string) => !!permissions[res]?.includes(act);
}

/** JSON fetch helper for admin APIs. Throws Error(message) on non-2xx. */
export async function api<T = any>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, ...rest } = init ?? {};
  const r = await fetch(url, {
    cache: 'no-store',
    ...rest,
    headers: json !== undefined ? { 'content-type': 'application/json', ...(rest.headers || {}) } : rest.headers,
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  });
  const body = await r.json().catch(() => ({}));
  if (r.status === 401 && typeof window !== 'undefined') location.href = `/admin/login?next=${encodeURIComponent(location.pathname)}`;
  if (!r.ok) throw new Error(body.error || `Request failed (${r.status})`);
  return body as T;
}

/** Load-on-mount + reload hook. */
export function useLoad<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const reload = useCallback(async () => {
    if (!url) return;
    setLoading(true);
    try { setData(await api<T>(url)); setError(''); } catch (e) { setError((e as Error).message); } finally { setLoading(false); }
  }, [url]);
  useEffect(() => { reload(); }, [reload]);
  return { data, error, loading, reload, setData };
}

export const bdt = (minor: number) => (minor === 0 ? 'Free' : `৳${(minor / 100).toLocaleString('en-BD')}`);
export const STATUS_STYLE: Record<string, string> = {
  published: 'bg-emerald-100 text-emerald-800',
  draft: 'bg-amber-100 text-amber-800',
  review: 'bg-sky-100 text-sky-800',
  archived: 'bg-stone-200 text-stone-700',
};

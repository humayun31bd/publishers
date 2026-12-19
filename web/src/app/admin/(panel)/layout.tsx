'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import ThemeToggle from '@/components/ThemeToggle';
import { AdminProvider, type AdminMe } from '../_lib';

const NAV: { href: string; label: string; icon: string; res: string }[] = [
  { href: '/admin', label: 'Dashboard', icon: '📊', res: 'dashboard' },
  { href: '/admin/books', label: 'Books', icon: '📚', res: 'books' },
  { href: '/admin/books/new', label: 'Publish book', icon: '🚀', res: 'books' },
  { href: '/admin/bijoy', label: 'Bijoy → Unicode', icon: '🔤', res: 'books' },
  { href: '/admin/orders', label: 'Orders', icon: '🧾', res: 'orders' },
  { href: '/admin/authors', label: 'Authors', icon: '✍️', res: 'authors' },
  { href: '/admin/publishers', label: 'Publishers', icon: '🏢', res: 'publishers' },
  { href: '/admin/users', label: 'Users & roles', icon: '👥', res: 'users' },
  { href: '/admin/site', label: 'Website', icon: '🎨', res: 'site' },
  { href: '/admin/settings', label: 'Website features', icon: '⚙️', res: 'settings' },
];

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<AdminMe | null>(null);
  const [denied, setDenied] = useState('');
  const [open, setOpen] = useState(false);
  const path = usePathname();

  useEffect(() => {
    fetch('/api/admin/me', { cache: 'no-store' }).then(async (r) => {
      if (r.status === 401) return location.replace(`/admin/login?next=${encodeURIComponent(location.pathname)}`);
      const j = await r.json();
      if (!r.ok) return setDenied(j.error || 'No admin access');
      setMe(j);
    });
  }, []);
  useEffect(() => setOpen(false), [path]);

  if (denied) return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="card max-w-sm space-y-3 p-6 text-center">
        <h1 className="text-lg font-semibold">Access denied</h1>
        <p className="text-sm text-stone-500">{denied}. Sign in with a staff account.</p>
        <button className="btn" onClick={async () => { await fetch('/api/auth/me', { method: 'DELETE' }); location.href = '/admin/login'; }}>Switch account</button>
      </div>
    </div>
  );
  if (!me) return <div className="flex min-h-screen items-center justify-center text-stone-500">Loading admin…</div>;

  const items = NAV.filter((n) => me.permissions[n.res]?.includes(n.href.endsWith('/new') ? 'create' : 'read'));
  const active = (h: string) => (h === '/admin' ? path === '/admin' : path === h || (path.startsWith(h + '/') && !items.some((i) => i.href !== h && i.href.startsWith(h) && path.startsWith(i.href))));
  const logout = async () => { await fetch('/api/auth/me', { method: 'DELETE' }); location.href = '/admin/login'; };

  const sidebar = (
    <aside className="flex h-full w-64 flex-col border-r bg-white">
      <Link href="/admin" className="flex items-center gap-2 border-b px-5 py-4">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand font-bold text-white">A</span>
        <span className="font-serif font-bold text-brand">ARGG Admin</span>
      </Link>
      <nav className="flex-1 space-y-1 overflow-y-auto p-3 text-sm">
        {items.map((n) => (
          <Link key={n.href} href={n.href} className={`flex items-center gap-3 rounded-lg px-3 py-2 ${active(n.href) ? 'bg-brand text-white' : 'hover:bg-stone-100'}`}>
            <span aria-hidden>{n.icon}</span>{n.label}
          </Link>
        ))}
        <div className="my-3 border-t" />
        <a href="/" className="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-stone-100"><span aria-hidden>🌐</span>View website</a>
      </nav>
      <div className="border-t p-3 text-sm">
        <div className="truncate font-medium">{me.user.full_name || me.user.email}</div>
        <div className="mb-2 flex items-center gap-2 text-xs text-stone-500">
          <span className="badge bg-emerald-100 capitalize text-emerald-800">{me.user.role}</span>
          {me.user.publisher_name && <span className="truncate">{me.user.publisher_name}</span>}
        </div>
        <div className="flex items-center justify-between"><button className="text-xs text-red-600 hover:underline" onClick={logout}>Sign out</button><ThemeToggle /></div>
      </div>
    </aside>
  );

  return (
    <AdminProvider value={me}>
      <div className="flex min-h-screen">
        <div className="sticky top-0 hidden h-screen md:block">{sidebar}</div>
        {open && (
          <div className="fixed inset-0 z-40 md:hidden" onClick={() => setOpen(false)}>
            <div className="absolute inset-0 bg-black/40" />
            <div className="relative h-full" onClick={(e) => e.stopPropagation()}>{sidebar}</div>
          </div>
        )}
        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 flex items-center gap-3 border-b bg-white/90 px-4 py-3 backdrop-blur md:hidden">
            <button aria-label="Menu" className="text-xl" onClick={() => setOpen(true)}>☰</button>
            <span className="font-serif font-bold text-brand">ARGG Admin</span>
            <span className="ml-auto"><ThemeToggle /></span>
          </header>
          <main className="mx-auto max-w-6xl p-4 md:p-8">{children}</main>
        </div>
      </div>
    </AdminProvider>
  );
}

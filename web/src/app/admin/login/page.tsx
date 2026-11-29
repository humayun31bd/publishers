'use client';
import { useEffect, useState } from 'react';
import ThemeToggle from '@/components/ThemeToggle';

export default function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

  // Already signed in as staff? go straight in.
  useEffect(() => { fetch('/api/admin/me').then((r) => { if (r.ok) location.replace(next()); }); }, []);
  const next = () => { const n = new URLSearchParams(location.search).get('next') || '/admin'; return n.startsWith('/admin') ? n : '/admin'; };

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setMsg(''); setBusy(true);
    const r = await fetch('/api/admin/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setMsg(j.error ?? 'Login failed');
    location.replace(next());
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-emerald-950 via-stone-900 to-stone-950 p-4">
      <div className="absolute right-4 top-4 text-white"><ThemeToggle /></div>
      <form onSubmit={submit} className="card w-full max-w-sm space-y-4 p-7 shadow-2xl">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-brand text-xl font-bold text-white">A</div>
          <h1 className="text-xl font-semibold">ARGG Admin</h1>
          <p className="text-sm text-stone-500">Staff sign in: admin, editor, publisher</p>
        </div>
        <div><label className="label" htmlFor="email">Email</label>
          <input id="email" className="input" type="email" autoComplete="username" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div><label className="label" htmlFor="pw">Password</label>
          <div className="relative">
            <input id="pw" className="input pr-14" type={show ? 'text' : 'password'} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            <button type="button" className="absolute inset-y-0 right-2 text-xs text-stone-500" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button>
          </div></div>
        <button className="btn w-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        {msg && <p role="alert" className="rounded-lg bg-red-50 p-2 text-center text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{msg}</p>}
        <p className="text-center text-xs text-stone-500"><a href="/" className="hover:underline">← Back to website</a></p>
      </form>
    </div>
  );
}

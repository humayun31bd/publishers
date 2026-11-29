'use client';
import { useState } from 'react';

export default function Login() {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setMsg(''); setBusy(true);
    const r = await fetch(`/api/auth/${mode}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password, full_name: name || undefined }) });
    const j = await r.json();
    setBusy(false);
    if (!r.ok) return setMsg(j.error ?? 'Failed');
    location.href = new URLSearchParams(location.search).get('next') || '/';
  }
  return (
    <form onSubmit={submit} className="card mx-auto mt-8 max-w-sm space-y-3 p-6">
      <h1 className="text-xl font-semibold">{mode === 'login' ? 'Login' : 'Create account'}</h1>
      {mode === 'signup' && <input className="input" placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} />}
      <input className="input" type="email" required placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input className="input" type="password" required minLength={6} placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
      <button className="btn w-full" disabled={busy}>{mode === 'login' ? 'Login' : 'Sign up'}</button>
      {msg && <p className="text-sm text-red-600">{msg}</p>}
      <button type="button" className="text-sm text-brand" onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}>
        {mode === 'login' ? 'New here? Create an account' : 'Have an account? Login'}
      </button>
    </form>
  );
}

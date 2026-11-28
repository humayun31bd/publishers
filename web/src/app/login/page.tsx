'use client';
import { useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';

export default function Login() {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [msg, setMsg] = useState('');
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setMsg('');
    const sb = supabaseBrowser();
    const { error } = mode === 'login'
      ? await sb.auth.signInWithPassword({ email, password })
      : await sb.auth.signUp({ email, password, options: { data: { full_name: name } } });
    if (error) return setMsg(error.message);
    if (mode === 'signup') return setMsg('Check your email to confirm, then log in.');
    location.href = new URLSearchParams(location.search).get('next') || '/';
  }
  return (
    <form onSubmit={submit} className="card mx-auto mt-8 max-w-sm space-y-3 p-6">
      <h1 className="text-xl font-semibold">{mode === 'login' ? 'Login' : 'Create account'}</h1>
      {mode === 'signup' && <input className="input" placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} />}
      <input className="input" type="email" required placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input className="input" type="password" required minLength={6} placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
      <button className="btn w-full">{mode === 'login' ? 'Login' : 'Sign up'}</button>
      {msg && <p className="text-sm text-stone-600">{msg}</p>}
      <button type="button" className="text-sm text-brand" onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}>
        {mode === 'login' ? 'New here? Create an account' : 'Have an account? Login'}
      </button>
    </form>
  );
}

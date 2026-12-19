'use client';
import { useEffect, useState } from 'react';

type Feature = { label: string; help: string };

export default function SettingsPage() {
  const [flags, setFlags] = useState<Record<string, boolean> | null>(null);
  const [features, setFeatures] = useState<Record<string, Feature>>({});
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    fetch('/api/admin/settings', { cache: 'no-store' }).then(async (r) => {
      const j = await r.json();
      if (!r.ok) return setErr(j.error || 'Failed to load');
      setFlags(j.flags); setFeatures(j.features);
    });
  }, []);

  async function toggle(key: string, on: boolean) {
    setBusy(key); setErr('');
    const r = await fetch('/api/admin/settings', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key, on }) });
    const j = await r.json();
    setBusy('');
    if (!r.ok) return setErr(j.error || 'Failed');
    setFlags(j.flags);
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Website features</h1>
      {err && <div className="rounded bg-red-50 p-3 text-sm text-red-700">{err}</div>}
      {!flags ? <p className="text-stone-500">Loading…</p> : (
        <div className="card divide-y">
          {Object.entries(features).map(([key, f]) => (
            <label key={key} className="flex items-center justify-between gap-4 p-4">
              <div>
                <div className="font-medium">{f.label}</div>
                <div className="text-sm text-stone-500">{f.help}</div>
              </div>
              <button type="button" role="switch" aria-checked={flags[key]} disabled={busy === key} onClick={() => toggle(key, !flags[key])}
                className={`relative h-7 w-12 shrink-0 rounded-full transition ${flags[key] ? 'bg-emerald-600' : 'bg-stone-300'} disabled:opacity-50`}>
                <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${flags[key] ? 'left-6' : 'left-1'}`} />
              </button>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

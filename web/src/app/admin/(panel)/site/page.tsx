'use client';
import { useEffect, useMemo, useState } from 'react';
import { GROUPS, type FieldKind, type SiteContent } from '@/lib/site-schema';

const pretty = (k: string) => k.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

export default function SiteEditor() {
  const [c, setC] = useState<SiteContent | null>(null);
  const [defaults, setDefaults] = useState<SiteContent | null>(null);
  const [saved, setSaved] = useState('');
  const [tab, setTab] = useState<string>(GROUPS[0].key);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch('/api/admin/site', { cache: 'no-store' }).then(async (r) => {
      const j = await r.json();
      if (!r.ok) return setMsg({ ok: false, text: j.error || 'Failed to load' });
      setC(j.content); setDefaults(j.defaults); setSaved(JSON.stringify(j.content));
    });
  }, []);
  const dirty = useMemo(() => !!c && JSON.stringify(c) !== saved, [c, saved]);

  const set = (g: string, f: string, v: unknown) => setC((p: any) => ({ ...p, [g]: { ...p[g], [f]: v } }));

  async function save() {
    setBusy(true); setMsg(null);
    const r = await fetch('/api/admin/site', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ content: c }) });
    const j = await r.json();
    setBusy(false);
    if (!r.ok) return setMsg({ ok: false, text: j.error || 'Save failed' });
    setC(j.content); setSaved(JSON.stringify(j.content));
    setMsg({ ok: true, text: 'Saved. The website is updated.' });
  }

  function resetGroup(g: string) {
    if (!defaults || !confirm('Reset this section to the default values?')) return;
    setC((p: any) => ({ ...p, [g]: (defaults as any)[g] }));
  }

  if (!c) return <p className="text-stone-500">{msg?.text ?? 'Loading…'}</p>;
  const group = GROUPS.find((g) => g.key === tab)!;
  const val = (c as any)[group.key];

  const field = (name: string, kind: FieldKind) => {
    const v = val[name];
    const label = <span className="label">{pretty(name)}</span>;
    if (kind === 'bool') return (
      <label key={name} className="flex items-center justify-between rounded-lg border p-3">
        <span className="text-sm font-medium">{pretty(name)}</span>
        <button type="button" role="switch" aria-checked={!!v} onClick={() => set(group.key, name, !v)}
          className={`relative h-6 w-11 rounded-full transition ${v ? 'bg-emerald-600' : 'bg-stone-300'}`}>
          <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${v ? 'left-[22px]' : 'left-0.5'}`} />
        </button>
      </label>
    );
    if (kind === 'color') return (
      <label key={name} className="block">{label}
        <div className="flex items-center gap-2">
          <input type="color" value={v} onChange={(e) => set(group.key, name, e.target.value)} className="h-10 w-14 cursor-pointer rounded border" />
          <input className="input font-mono" value={v} onChange={(e) => set(group.key, name, e.target.value)} />
        </div>
      </label>
    );
    if (kind === 'lang' || kind === 'langarea') {
      const Tag = kind === 'langarea' ? 'textarea' : 'input';
      return (
        <div key={name} className="space-y-2 sm:col-span-2">{label}
          <div className="grid gap-2 sm:grid-cols-2">
            {(['bn', 'en'] as const).map((lng) => (
              <div key={lng} className="relative">
                <span className="absolute right-2 top-2 text-[10px] font-bold uppercase text-stone-400">{lng}</span>
                <Tag className="input pr-8" rows={3} value={v?.[lng] ?? ''} onChange={(e: any) => set(group.key, name, { ...v, [lng]: e.target.value })} />
              </div>
            ))}
          </div>
        </div>
      );
    }
    if (kind === 'textarea') return <label key={name} className="block sm:col-span-2">{label}<textarea className="input" rows={3} value={v} onChange={(e) => set(group.key, name, e.target.value)} /></label>;
    return <label key={name} className="block">{label}<input className="input" type={kind === 'url' ? 'url' : 'text'} value={v} onChange={(e) => set(group.key, name, e.target.value)} /></label>;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Website</h1>
          <p className="text-sm text-stone-500">Edit every text, colour, contact and section of the public site. Bangla (bn) and English (en).</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <a href="/" target="_blank" className="btn-outline">Preview ↗</a>
          <button className="btn" disabled={!dirty || busy} onClick={save}>{busy ? 'Saving…' : dirty ? 'Save changes' : 'Saved'}</button>
        </div>
      </div>
      {msg && <div className={`rounded p-3 text-sm ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>{msg.text}</div>}
      <div className="grid gap-4 md:grid-cols-[220px_1fr]">
        <nav className="card h-fit p-2 text-sm">
          {GROUPS.map((g) => (
            <button key={g.key} onClick={() => setTab(g.key)} className={`block w-full rounded-lg px-3 py-2 text-left ${tab === g.key ? 'bg-brand text-white' : 'hover:bg-stone-100'}`}>{g.title}</button>
          ))}
        </nav>
        <section className="card space-y-4 p-5">
          <div className="flex items-start justify-between gap-3">
            <div><h2 className="text-lg font-semibold">{group.title}</h2>{group.help && <p className="text-sm text-stone-500">{group.help}</p>}</div>
            <button className="text-xs text-stone-500 hover:text-red-600" onClick={() => resetGroup(group.key)}>Reset to default</button>
          </div>
          {group.key === 'theme' && (
            <div className="overflow-hidden rounded-xl border" style={{ background: val.paper }}>
              <div className="p-5" style={{ background: val.ink, color: '#fff', borderBottom: `2px solid ${val.gold}` }}>
                <div className="text-xs uppercase tracking-[.3em]" style={{ color: val.gold }}>Preview</div>
                <div className="font-serif text-2xl">{c.brand.name.en}</div>
              </div>
              <div className="flex gap-2 p-5">
                <span className="rounded-full px-4 py-2 text-sm text-white" style={{ background: val.brand }}>Primary</span>
                <span className="rounded-full px-4 py-2 text-sm" style={{ background: val.gold, color: val.ink }}>Accent</span>
              </div>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">{Object.entries(group.fields).map(([n, k]) => field(n, k))}</div>
        </section>
      </div>
    </div>
  );
}

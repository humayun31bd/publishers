'use client';
import { useEffect, useState } from 'react';

const empty = { pen_name: '', full_name: '', photo_url: '', cover_url: '', bio: '', biography_long: '', date_of_birth: '', nationality: 'Bangladeshi', location: '', email: '', phone: '', website: '', socials: { facebook: '', x: '', linkedin: '', youtube: '' } as Record<string, string>, genres: [] as string[], awards: [] as { title: string; year?: string }[], education: [] as { degree: string; institution?: string; year?: string }[] };

async function upload(file: File, bucket: string) {
  const f = new FormData(); f.append('file', file); f.append('bucket', bucket);
  const r = await fetch('/api/upload/image', { method: 'POST', body: f });
  return (await r.json()).url as string;
}

export default function ProfileEditor() {
  const [p, setP] = useState(empty);
  const [msg, setMsg] = useState('');
  useEffect(() => { fetch('/api/author/profile').then((r) => r.json()).then((j) => j.author && setP({ ...empty, ...Object.fromEntries(Object.entries(j.author).map(([k, v]) => [k, v ?? ''])) } as any)); }, []);
  const set = (k: string, v: unknown) => setP({ ...p, [k]: v });
  async function save() {
    const { socials, genres, awards, education, ...rest } = p;
    const body: any = { ...rest, socials, genres, awards, education };
    for (const k of ['id', 'user_id', 'slug', 'verified', 'created_at', 'updated_at']) delete body[k];
    const r = await fetch('/api/author/profile', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json();
    setMsg(r.ok ? 'Saved ✓' : (j.issues?.map((i: any) => `${i.path.join('.')}: ${i.message}`).join(', ') ?? j.error));
  }
  const F = (k: keyof typeof empty, label: string, type = 'text') => (
    <label className="block text-sm">{label}<input className="input mt-1" type={type} value={(p as any)[k] ?? ''} onChange={(e) => set(k, e.target.value)} /></label>
  );
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <h1 className="text-2xl font-semibold">Author profile</h1>
      <div className="card grid gap-4 p-5 md:grid-cols-2">
        {F('pen_name', 'Pen name *')}{F('full_name', 'Full legal name')}
        {F('email', 'Public email', 'email')}{F('phone', 'Phone')}
        {F('date_of_birth', 'Date of birth', 'date')}{F('nationality', 'Nationality')}
        {F('location', 'Location')}{F('website', 'Website (https://)')}
        <label className="text-sm">Photo<input type="file" accept="image/*" className="mt-1 block" onChange={async (e) => e.target.files?.[0] && set('photo_url', await upload(e.target.files[0], 'author-photos'))} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {p.photo_url && <img src={p.photo_url} alt="" className="mt-2 h-20 w-20 rounded-full object-cover" />}</label>
        <label className="text-sm">Cover banner<input type="file" accept="image/*" className="mt-1 block" onChange={async (e) => e.target.files?.[0] && set('cover_url', await upload(e.target.files[0], 'author-photos'))} /></label>
        <label className="text-sm md:col-span-2">Short bio<textarea className="input mt-1" maxLength={600} value={p.bio} onChange={(e) => set('bio', e.target.value)} /></label>
        <label className="text-sm md:col-span-2">Full biography<textarea className="input mt-1 min-h-40" value={p.biography_long} onChange={(e) => set('biography_long', e.target.value)} /></label>
        <label className="text-sm md:col-span-2">Genres (comma separated)<input className="input mt-1" value={p.genres.join(', ')} onChange={(e) => set('genres', e.target.value.split(',').map((s) => s.trim()).filter(Boolean))} /></label>
        {Object.keys(p.socials).map((s) => (
          <label key={s} className="text-sm capitalize">{s}<input className="input mt-1" value={p.socials[s] ?? ''} onChange={(e) => set('socials', { ...p.socials, [s]: e.target.value })} /></label>
        ))}
      </div>
      <div className="card space-y-2 p-5">
        <div className="flex items-center"><b>Awards</b><button className="ml-auto text-sm text-brand" onClick={() => set('awards', [...p.awards, { title: '', year: '' }])}>+ Add</button></div>
        {p.awards.map((a, i) => (
          <div key={i} className="flex gap-2"><input className="input" placeholder="Award" value={a.title} onChange={(e) => set('awards', p.awards.map((x, j) => j === i ? { ...x, title: e.target.value } : x))} /><input className="input w-24" placeholder="Year" value={a.year ?? ''} onChange={(e) => set('awards', p.awards.map((x, j) => j === i ? { ...x, year: e.target.value } : x))} /></div>
        ))}
        <div className="flex items-center pt-2"><b>Education</b><button className="ml-auto text-sm text-brand" onClick={() => set('education', [...p.education, { degree: '', institution: '', year: '' }])}>+ Add</button></div>
        {p.education.map((a, i) => (
          <div key={i} className="flex gap-2">{(['degree', 'institution', 'year'] as const).map((f) => <input key={f} className="input" placeholder={f} value={(a as any)[f] ?? ''} onChange={(e) => set('education', p.education.map((x, j) => j === i ? { ...x, [f]: e.target.value } : x))} />)}</div>
        ))}
      </div>
      <div className="flex items-center gap-3"><button className="btn" onClick={save}>Save profile</button><span className="text-sm">{msg}</span></div>
    </div>
  );
}

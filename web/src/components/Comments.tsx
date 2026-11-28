'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';

type C = { id: string; body: string; parent_id: string | null; created_at: string; profiles?: { full_name: string | null } | null };

export default function Comments({ chapterId, loggedIn }: { chapterId: string; loggedIn: boolean }) {
  const [list, setList] = useState<C[]>([]);
  const [body, setBody] = useState('');
  const [reply, setReply] = useState<string | null>(null);
  const load = () => fetch(`/api/chapters/${chapterId}/comments`).then((r) => r.json()).then((j) => setList(j.comments ?? []));
  useEffect(() => { load(); }, [chapterId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function post() {
    if (!body.trim()) return;
    const r = await fetch(`/api/chapters/${chapterId}/comments`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ body, parent_id: reply ?? undefined }) });
    if (r.ok) { setBody(''); setReply(null); load(); }
  }
  const roots = list.filter((c) => !c.parent_id);
  const item = (c: C) => (
    <div key={c.id} className="rounded-lg bg-stone-50 p-3">
      <div className="text-xs text-stone-500">{c.profiles?.full_name || 'Reader'} • {new Date(c.created_at).toLocaleString()}</div>
      <div className="whitespace-pre-wrap">{c.body}</div>
      {loggedIn && !c.parent_id && <button className="text-xs text-brand" onClick={() => setReply(c.id)}>Reply</button>}
    </div>
  );
  return (
    <div className="card space-y-4 p-5">
      <h2 className="font-semibold">Discussion ({list.length})</h2>
      {loggedIn ? (
        <div className="space-y-2">
          {reply && <div className="text-xs">Replying… <button className="text-red-600" onClick={() => setReply(null)}>cancel</button></div>}
          <textarea className="input min-h-24" value={body} onChange={(e) => setBody(e.target.value)} placeholder="Share your thoughts on this chapter…" maxLength={2000} />
          <button className="btn" onClick={post}>Post comment</button>
        </div>
      ) : (
        <Link href="/login" className="text-brand underline">Login to comment</Link>
      )}
      <div className="space-y-3">
        {roots.map((r) => (
          <div key={r.id} className="space-y-2">
            {item(r)}
            <div className="ml-6 space-y-2">{list.filter((c) => c.parent_id === r.id).map(item)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

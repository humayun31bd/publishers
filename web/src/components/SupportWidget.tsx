'use client';
import { useState } from 'react';

type Msg = { role: 'user' | 'assistant'; content: string };

export default function SupportWidget() {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([{ role: 'assistant', content: 'আসসালামু আলাইকুম! How can I help you with ARGG Publications?' }]);
  const [text, setText] = useState('');
  const [ticket, setTicket] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function send() {
    if (!text.trim()) return;
    const next = [...msgs, { role: 'user' as const, content: text }];
    setMsgs(next); setText(''); setBusy(true);
    const r = await fetch('/api/support/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages: next.slice(1), ticket_id: ticket }) });
    const j = await r.json();
    setBusy(false);
    if (j.ticket_id) setTicket(j.ticket_id);
    setMsgs([...next, { role: 'assistant', content: (j.reply ?? j.error) + (j.escalated ? '\n\n📧 Forwarded to support@arggbd.com' : '') }]);
  }

  return (
    <div className="fixed bottom-20 right-4 z-40 md:bottom-6">
      {open && (
        <div className="card mb-3 flex h-[28rem] w-[22rem] max-w-[calc(100vw-2rem)] flex-col overflow-hidden">
          <div className="bg-brand px-4 py-3 text-sm font-semibold text-white">AI Support • support@arggbd.com</div>
          <div className="flex-1 space-y-2 overflow-y-auto p-3 text-sm">
            {msgs.map((m, i) => (
              <div key={i} className={`whitespace-pre-wrap rounded-lg px-3 py-2 ${m.role === 'user' ? 'ml-8 bg-brand/10' : 'mr-8 bg-stone-100'}`}>{m.content}</div>
            ))}
            {busy && <div className="text-stone-400">Typing…</div>}
          </div>
          <form className="flex gap-2 border-t p-2" onSubmit={(e) => { e.preventDefault(); send(); }}>
            <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask anything…" />
            <button className="btn" disabled={busy}>Send</button>
          </form>
        </div>
      )}
      <button onClick={() => setOpen(!open)} className="ml-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand text-2xl text-white shadow-lg" aria-label="Support">
        {open ? '×' : '?'}
      </button>
    </div>
  );
}

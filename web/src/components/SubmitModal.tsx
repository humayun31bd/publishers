'use client';
import { useState } from 'react';

export function SubmitModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({ title: '', author: '', email: '', genre: 'fiction', message: '' });
  const [done, setDone] = useState(false);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="card w-full max-w-lg p-6" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center"><h2 className="font-serif text-xl font-bold">Submit Your Manuscript</h2><button className="ml-auto text-xl text-stone-500" onClick={onClose}>×</button></div>
        {done ? (
          <div className="space-y-4 py-8 text-center">
            <div className="text-4xl">🎉</div>
            <h3 className="text-lg font-semibold">Manuscript Received!</h3>
            <p className="text-sm text-stone-500">Our editorial board will review your submission and get back to you within 5 business days.</p>
            <button className="btn" onClick={() => { setDone(false); setStep(1); onClose(); }}>Close</button>
          </div>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); if (step === 1) setStep(2); else setDone(true); }} className="space-y-4">
            {step === 1 ? (
              <>
                <div><label className="label">Book Title *</label><input className="input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Journey of the River" /></div>
                <div><label className="label">Author Name / Pen Name *</label><input className="input" required value={form.author} onChange={(e) => setForm({ ...form, author: e.target.value })} placeholder="e.g. Rahim Uddin" /></div>
                <div><label className="label">Email Address *</label><input className="input" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="author@example.com" /></div>
                <button type="submit" className="btn w-full">Continue to Details →</button>
              </>
            ) : (
              <>
                <div><label className="label">Genre</label>
                  <select className="input" value={form.genre} onChange={(e) => setForm({ ...form, genre: e.target.value })}>
                    <option value="fiction">Literary Fiction</option><option value="nonfiction">Nonfiction & Essay</option><option value="poetry">Poetry</option><option value="academic">Academic / Text</option>
                  </select></div>
                <div><label className="label">Synopsis / Pitch</label><textarea className="input min-h-24" placeholder="Briefly describe your book…" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} /></div>
                <div className="flex gap-2">
                  <button type="button" className="btn-outline" onClick={() => setStep(1)}>← Back</button>
                  <button type="submit" className="btn flex-1">Submit Manuscript</button>
                </div>
              </>
            )}
          </form>
        )}
      </div>
    </div>
  );
}

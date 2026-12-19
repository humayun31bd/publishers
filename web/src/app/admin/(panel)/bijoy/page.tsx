'use client';
import { useMemo, useState } from 'react';
import { autoBijoyToUnicode, bijoyToUnicode } from '@/lib/bijoy';

/** Paste Bijoy (SutonnyMJ) text, get Unicode. Runs fully in the browser. */
export default function BijoyTool() {
  const [src, setSrc] = useState('');
  const [force, setForce] = useState(false);
  const [copied, setCopied] = useState(false);
  const res = useMemo(() => (force ? { text: bijoyToUnicode(src), converted: -1 } : autoBijoyToUnicode(src)), [src, force]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Bijoy → Unicode</h1>
        <p className="text-sm text-stone-500">বিজয় (SutonnyMJ) ফন্টের লেখা পেস্ট করুন, ইউনিকোড পাবেন। Manuscripts uploaded as .docx / .txt / .pdf are converted automatically.</p>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={force} onChange={(e) => setForce(e.target.checked)} /> Convert everything (also lines that look like English)</label>
      <div className="grid gap-4 md:grid-cols-2">
        <label className="block"><span className="label">Bijoy text</span>
          <textarea className="input h-96 font-mono" value={src} onChange={(e) => setSrc(e.target.value)} placeholder="Avgvi evsjv" />
        </label>
        <label className="block"><span className="label">Unicode {res.converted >= 0 && `(${res.converted} paragraph(s) converted)`}</span>
          <textarea className="input h-96" readOnly value={res.text} />
        </label>
      </div>
      <button className="btn" disabled={!res.text} onClick={async () => { await navigator.clipboard.writeText(res.text); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
        {copied ? 'Copied' : 'Copy Unicode'}
      </button>
    </div>
  );
}

'use client';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';

export default function Verify() {
  const { bookId } = useParams<{ bookId: string }>();
  const [r, setR] = useState<any>(null);
  useEffect(() => { fetch(`/api/verify/${bookId}`).then((x) => x.json()).then(setR); }, [bookId]);
  if (!r) return <p>Verifying signature…</p>;
  if (r.error) return <p>{r.error}</p>;
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className={`rounded-xl p-6 text-center ${r.valid ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-800'}`}>
        <div className="text-4xl">{r.valid ? '✔' : '✖'}</div>
        <h1 className="text-xl font-semibold">{r.valid ? 'Authentic & unmodified' : 'Signature invalid'}</h1>
        <p className="text-sm">{r.book.title} • signed by {r.signer} • {r.algorithm}</p>
      </div>
      <div className="card divide-y text-sm">
        {r.chapters.map((c: any) => (
          <div key={c.id} className="flex justify-between p-3"><span>{c.title}</span><span>{c.intact && c.signature_valid ? '✔ valid' : '✖ invalid'}</span></div>
        ))}
      </div>
      <details className="card p-3 text-xs"><summary>Content hash & public key</summary><pre className="overflow-x-auto">{r.book.content_hash}{'\n\n'}{r.public_key}</pre></details>
    </div>
  );
}

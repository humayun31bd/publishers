'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { PaymentDetails } from '@/components/PaymentDetails';

const bdt = (m: number) => `৳${(m / 100).toLocaleString()}`;

export default function Cart() {
  const [data, setData] = useState<{ items: any[]; total_minor: number } | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [amt, setAmt] = useState('');
  const pwyw = Date.now() < new Date('2027-01-06T00:00:00+06:00').getTime();
  const load = () => fetch('/api/cart').then(async (r) => { if (r.status === 401) { location.href = '/login?next=/cart'; return; } setData(await r.json()); });
  useEffect(() => {
    load();
    const p = new URLSearchParams(location.search).get('payment');
    if (p) setErr(`Payment ${p}. Please try again.`);
  }, []);
  async function remove(id: string) { await fetch(`/api/cart?book_id=${id}`, { method: 'DELETE' }); load(); }
  async function checkout() {
    setBusy(true); setErr('');
    const r = await fetch('/api/checkout', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(pwyw && amt !== '' ? { amount_bdt: Number(amt) } : {}),
    });
    const j = await r.json();
    if (!r.ok) { setBusy(false); return setErr(j.error); }
    location.href = j.redirect;
  }
  if (!data) return <p>Loading…</p>;
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-semibold">Cart</h1>
      {err && <div className="rounded bg-red-50 p-3 text-sm text-red-700">{err}</div>}
      {!data.items.length && <p className="text-stone-500">Your cart is empty. <Link href="/books" className="text-brand">Browse books</Link></p>}
      <div className="card divide-y">
        {data.items.map((i) => (
          <div key={i.book_id} className="flex items-center gap-3 p-3">
            <div className="h-16 w-11 shrink-0 overflow-hidden rounded bg-brand/20">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {i.books?.cover_url && <img src={i.books.cover_url} alt="" className="h-full w-full object-cover" />}
            </div>
            <div className="flex-1"><div className="font-medium">{i.books?.title}</div><div className="text-xs text-stone-500">{i.books?.authors?.pen_name}</div></div>
            <div className="font-semibold">{bdt(i.books?.price_minor ?? 0)}</div>
            <button className="text-sm text-red-600" onClick={() => remove(i.book_id)}>×</button>
          </div>
        ))}
      </div>
      {!!data.items.length && pwyw && (
        <div className="card space-y-2 p-4">
          <div className="text-sm">৫ জানুয়ারি ২০২৭ পর্যন্ত ইচ্ছা ও সামর্থ্য অনুযায়ী যেকোনো অঙ্ক দিয়ে পুরো ই-বুক পড়তে পারবেন। ন্যূনতম মূল্য নেই।</div>
          <label className="flex items-center gap-2 text-sm">আপনার পছন্দের মূল্য ৳
            <input type="number" min={0} step="1" className="w-32 rounded border px-2 py-1" placeholder={String(data.total_minor / 100)} value={amt} onChange={(e) => setAmt(e.target.value)} />
          </label>
          <div className="text-xs text-stone-500">৳0 দিলে বিনামূল্যে লাইব্রেরিতে যোগ হবে। অনলাইন পেমেন্টে কমপক্ষে ৳10।</div>
        </div>
      )}
      {!!data.items.length && (
        <div className="card flex items-center justify-between p-4">
          <div><div className="text-sm text-stone-500">Total</div><div className="text-2xl font-bold text-brand">{pwyw && amt !== '' ? `৳${Number(amt).toLocaleString()}` : bdt(data.total_minor)}</div></div>
          <button className="btn" onClick={checkout} disabled={busy}>{busy ? 'Redirecting…' : 'Pay with bKash / Nagad / Card'}</button>
        </div>
      )}
      <p className="text-xs text-stone-500">Secure payment by SSLCommerz. Books are added to your Library instantly after payment. Digital books are read online only and cannot be downloaded.</p>
      <PaymentDetails lang="bn" />
    </div>
  );
}

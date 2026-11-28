'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function AddToCart({ bookId, loggedIn }: { bookId: string; loggedIn: boolean }) {
  const r = useRouter();
  const [msg, setMsg] = useState('');
  async function add(buyNow: boolean) {
    if (!loggedIn) return r.push('/login?next=' + encodeURIComponent(location.pathname));
    const res = await fetch('/api/cart', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ book_id: bookId }) });
    const j = await res.json();
    if (!res.ok) return setMsg(j.error);
    if (buyNow) r.push('/cart'); else setMsg('Added to cart ✓');
  }
  return (
    <div className="flex items-center gap-2">
      <button className="btn" onClick={() => add(true)}>Buy now</button>
      <button className="btn-outline" onClick={() => add(false)}>Add to cart</button>
      {msg && <span className="text-sm text-stone-500">{msg}</span>}
    </div>
  );
}

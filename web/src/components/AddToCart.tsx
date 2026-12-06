'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

/** Buy now never needs a login: it opens the guest order form. Add to cart stays for signed-in readers. */
export default function AddToCart({ bookId, loggedIn }: { bookId: string; loggedIn: boolean }) {
  const r = useRouter();
  const [msg, setMsg] = useState('');
  async function add() {
    if (!loggedIn) return r.push('/login?next=' + encodeURIComponent(location.pathname));
    const res = await fetch('/api/cart', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ book_id: bookId }) });
    const j = await res.json();
    setMsg(res.ok ? 'Added to cart ✓' : j.error);
  }
  return (
    <div className="flex items-center gap-2">
      <button className="btn" onClick={() => r.push(`/order?book=${bookId}`)}>Buy now</button>
      <button className="btn-outline" onClick={add}>Add to cart</button>
      {msg && <span className="text-sm text-stone-500">{msg}</span>}
    </div>
  );
}

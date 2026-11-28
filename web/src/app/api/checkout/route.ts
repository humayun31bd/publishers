import { NextResponse } from 'next/server';
import { randomBytes } from 'node:crypto';
import { requireUser, HttpError } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase/server';
import { initSession } from '@/lib/sslcommerz';
import { handle, siteUrl } from '@/lib/http';
import { fulfillOrder } from '@/lib/orders';

/** Cart -> pending order -> SSLCommerz session. Prices are always re-read from DB. */
export const POST = handle(async () => {
  const user = await requireUser();
  const db = supabaseAdmin();
  const { data: cart } = await db.from('cart_items').select('book_id, books(id, title, price_minor, status)').eq('user_id', user.id);
  const items = (cart ?? []).map((c: any) => c.books).filter((b: any) => b && b.status === 'published');
  if (!items.length) throw new HttpError(400, 'Cart is empty');
  const { data: owned } = await db.from('purchases').select('book_id').eq('user_id', user.id).in('book_id', items.map((b: any) => b.id));
  const ownedSet = new Set((owned ?? []).map((o) => o.book_id));
  const buy = items.filter((b: any) => !ownedSet.has(b.id));
  if (!buy.length) throw new HttpError(409, 'All items already owned');
  const amount = buy.reduce((s: number, b: any) => s + b.price_minor, 0);
  const tranId = `PUB-${Date.now()}-${randomBytes(4).toString('hex')}`;
  const { data: order, error } = await db.from('orders').insert({ user_id: user.id, tran_id: tranId, amount_minor: amount }).select().single();
  if (error) throw error;
  await db.from('order_items').insert(buy.map((b: any) => ({ order_id: order.id, book_id: b.id, price_minor: b.price_minor })));

  if (amount === 0) {
    await fulfillOrder(order.id, { free: true });
    return NextResponse.json({ order_id: order.id, paid: true, redirect: `${siteUrl()}/library` });
  }
  const { data: profile } = await db.from('profiles').select('full_name, phone').eq('id', user.id).maybeSingle();
  const base = siteUrl();
  const s = await initSession({
    tranId, amountMinor: amount, currency: 'BDT',
    customer: { name: profile?.full_name ?? '', email: user.email, phone: profile?.phone ?? undefined },
    productName: buy.map((b: any) => b.title).join(', '),
    successUrl: `${base}/api/payments/sslcommerz/return?status=success`,
    failUrl: `${base}/api/payments/sslcommerz/return?status=fail`,
    cancelUrl: `${base}/api/payments/sslcommerz/return?status=cancel`,
    ipnUrl: `${base}/api/payments/sslcommerz/ipn`,
  });
  if ('error' in s) {
    await db.from('orders').update({ status: 'failed' }).eq('id', order.id);
    throw new HttpError(502, s.error);
  }
  return NextResponse.json({ order_id: order.id, redirect: s.gatewayUrl });
});

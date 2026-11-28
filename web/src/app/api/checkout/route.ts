import { NextResponse } from 'next/server';
import { randomBytes } from 'node:crypto';
import { requireUser, HttpError } from '@/lib/auth';
import { one, q, tx } from '@/lib/db';
import { initSession } from '@/lib/sslcommerz';
import { handle, siteUrl } from '@/lib/http';
import { fulfillOrder } from '@/lib/orders';

/** Cart -> pending order -> SSLCommerz session. Prices always re-read from DB. */
export const POST = handle(async () => {
  const user = await requireUser();
  const buy = await q<{ id: string; title: string; price_minor: number }>(
    `select b.id, b.title, b.price_minor from cart_items c join books b on b.id = c.book_id
     where c.user_id = $1 and b.status = 'published'
       and not exists (select 1 from purchases p where p.user_id = c.user_id and p.book_id = b.id)`,
    [user.id],
  );
  if (!buy.length) throw new HttpError(400, 'Cart is empty');
  const amount = buy.reduce((s, b) => s + b.price_minor, 0);
  const tranId = `PUB-${Date.now()}-${randomBytes(4).toString('hex')}`;
  const order = await tx(async (c) => {
    const o = (await c.query('insert into orders (user_id, tran_id, amount_minor) values ($1,$2,$3) returning id', [user.id, tranId, amount])).rows[0];
    for (const b of buy) await c.query('insert into order_items (order_id, book_id, price_minor) values ($1,$2,$3)', [o.id, b.id, b.price_minor]);
    return o;
  });

  if (amount === 0) {
    await fulfillOrder(order.id, { free: true });
    return NextResponse.json({ order_id: order.id, paid: true, redirect: `${siteUrl()}/library?paid=1` });
  }
  const base = siteUrl();
  const u = await one('select full_name, phone from users where id = $1', [user.id]);
  const s = await initSession({
    tranId, amountMinor: amount, currency: 'BDT',
    customer: { name: u?.full_name ?? '', email: user.email, phone: u?.phone ?? undefined },
    productName: buy.map((b) => b.title).join(', '),
    successUrl: `${base}/api/payments/sslcommerz/return?status=success`,
    failUrl: `${base}/api/payments/sslcommerz/return?status=fail`,
    cancelUrl: `${base}/api/payments/sslcommerz/return?status=cancel`,
    ipnUrl: `${base}/api/payments/sslcommerz/ipn`,
  });
  if ('error' in s) {
    await one(`update orders set status = 'failed' where id = $1`, [order.id]);
    throw new HttpError(502, s.error);
  }
  return NextResponse.json({ order_id: order.id, redirect: s.gatewayUrl });
});

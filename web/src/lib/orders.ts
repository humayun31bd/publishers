import { one, tx } from './db';
import { validate } from './sslcommerz';

/** Idempotently marks an order paid and grants entitlements (single transaction). */
export async function fulfillOrder(orderId: string, meta: Record<string, unknown> = {}) {
  return tx(async (c) => {
    const r = await c.query(
      `update orders set status = 'paid', paid_at = now(), gateway_payload = $2 where id = $1 and status = 'pending' returning user_id`,
      [orderId, JSON.stringify(meta)],
    );
    if (!r.rowCount) return false;
    const uid = r.rows[0].user_id;
    await c.query(
      `insert into purchases (user_id, book_id, order_id) select $1, book_id, $2 from order_items where order_id = $2 on conflict do nothing`,
      [uid, orderId],
    );
    await c.query(`delete from cart_items where user_id = $1 and book_id in (select book_id from order_items where order_id = $2)`, [uid, orderId]);
    return true;
  });
}

/** Validates gateway val_id against our order (tran_id + amount + currency) then fulfils. */
export async function settleFromGateway(tranId: string, valId: string) {
  const order = await one('select * from orders where tran_id = $1', [tranId]);
  if (!order) return { ok: false, error: 'Unknown order' };
  if (order.status === 'paid') return { ok: true, order };
  const v = await validate(valId);
  const amountMinor = Math.round(parseFloat(v.amount) * 100);
  const valid = (v.status === 'VALID' || v.status === 'VALIDATED') && v.tran_id === tranId && amountMinor === order.amount_minor && v.currency === order.currency;
  if (!valid) {
    await one(`update orders set status = 'failed', gateway_payload = $2 where id = $1 and status = 'pending'`, [order.id, JSON.stringify(v)]);
    return { ok: false, error: 'Validation failed', order };
  }
  await one('update orders set val_id = $2 where id = $1', [order.id, valId]);
  await fulfillOrder(order.id, v);
  return { ok: true, order };
}

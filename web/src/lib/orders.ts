import { supabaseAdmin } from './supabase/server';
import { validate } from './sslcommerz';

/** Idempotently marks an order paid and grants book entitlements. */
export async function fulfillOrder(orderId: string, meta: Record<string, unknown> = {}) {
  const db = supabaseAdmin();
  const { data: upd } = await db
    .from('orders')
    .update({ status: 'paid', paid_at: new Date().toISOString(), gateway_payload: meta })
    .eq('id', orderId)
    .eq('status', 'pending')
    .select('id, user_id')
    .maybeSingle();
  if (!upd) return false; // already processed
  const { data: items } = await db.from('order_items').select('book_id').eq('order_id', orderId);
  if (items?.length) {
    await db.from('purchases').upsert(items.map((i) => ({ user_id: upd.user_id, book_id: i.book_id, order_id: orderId })), { onConflict: 'user_id,book_id', ignoreDuplicates: true });
    await db.from('cart_items').delete().eq('user_id', upd.user_id).in('book_id', items.map((i) => i.book_id));
  }
  return true;
}

/** Validates a gateway val_id against our order (amount + currency + tran_id) then fulfils. */
export async function settleFromGateway(tranId: string, valId: string) {
  const db = supabaseAdmin();
  const { data: order } = await db.from('orders').select('*').eq('tran_id', tranId).maybeSingle();
  if (!order) return { ok: false, error: 'Unknown order' };
  if (order.status === 'paid') return { ok: true, order };
  const v = await validate(valId);
  const amountMinor = Math.round(parseFloat(v.amount) * 100);
  const valid = (v.status === 'VALID' || v.status === 'VALIDATED') && v.tran_id === tranId && amountMinor === order.amount_minor && v.currency === order.currency;
  if (!valid) {
    await db.from('orders').update({ status: 'failed', gateway_payload: v }).eq('id', order.id).eq('status', 'pending');
    return { ok: false, error: 'Validation failed', order };
  }
  await db.from('orders').update({ val_id: valId }).eq('id', order.id);
  await fulfillOrder(order.id, v);
  return { ok: true, order };
}

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { HttpError, isUuid } from '@/lib/auth';
import { one, q } from '@/lib/db';
import { handle } from '@/lib/http';
import { authorize } from '@/lib/rbac';
import { bookParcel, courierStatus, mapDeliveryStatus, redxAreas, trackingUrl } from '@/lib/couriers';
import { digitalMessage, emailDigital, issueDigitalAccess, whatsappLink } from '@/lib/digital';

type Ctx = { params: Promise<{ id: string }> };
const taka = z.coerce.number().min(0).max(10_000_000);

const Action = z.discriminatedUnion('action', [
  // Money received (bank / bKash / cash). Amount in taka; adds to what was already paid.
  z.object({ action: z.literal('payment'), amount: taka, method: z.enum(['bank', 'bkash', 'nagad', 'cash', 'cod', 'other']), ref: z.string().trim().max(120).optional() }),
  z.object({ action: z.literal('undo_payment') }),
  // Delivery
  z.object({ action: z.literal('no_delivery') }),
  z.object({
    action: z.literal('ship'),
    courier: z.enum(['steadfast', 'redx']),
    cod: taka.optional(),             // cash to collect; default = amount still due
    weight_grams: z.coerce.number().int().min(50).max(30000).default(500),
    note: z.string().trim().max(200).optional(),
    redx_area_id: z.coerce.number().int().positive().optional(),
    redx_area_name: z.string().trim().max(120).optional(),
  }),
  z.object({ action: z.literal('manual_ship'), courier_name: z.string().trim().min(2).max(60), tracking: z.string().trim().min(2).max(80), cod: taka.optional() }),
  z.object({ action: z.literal('refresh_tracking') }),
  z.object({ action: z.literal('redx_areas') }),
  // Digital copy
  z.object({ action: z.literal('send_digital'), via: z.enum(['email', 'whatsapp', 'both', 'link']) }),
  // Finish
  z.object({ action: z.literal('complete') }),
  z.object({ action: z.literal('cancel'), reason: z.string().trim().max(300).optional() }),
  z.object({ action: z.literal('reopen') }),
]);

const ORDER_COLS = `id, order_no, book_id, book_title, full_name, phone, email, quantity, format, district, address, note, status,
  payment_status, total_minor, paid_minor, delivery_status, courier, courier_consignment_id, tracking_code, reader_user_id, digital_sent_at, cod_minor`;

async function event(orderId: string, actor: string, action: string, data?: unknown) {
  await q('insert into order_events (order_id, actor_id, action, data) values ($1,$2,$3,$4)', [orderId, actor, action, data ? JSON.stringify(data) : null]);
}

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  await authorize('orders', 'read');
  const { id } = await ctx.params;
  if (!isUuid(id)) throw new HttpError(400, 'Bad id');
  const events = await q(
    `select e.action, e.data, e.created_at, u.full_name, u.email from order_events e left join users u on u.id = e.actor_id
      where e.order_id = $1 order by e.created_at desc limit 100`, [id]);
  return NextResponse.json({ events });
});

export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { user } = await authorize('orders', 'update');
  const { id } = await ctx.params;
  if (!isUuid(id)) throw new HttpError(400, 'Bad id');
  const a = Action.parse(await req.json());
  const o = await one(`select ${ORDER_COLS} from preorders where id = $1`, [id]);
  if (!o) throw new HttpError(404, 'Order not found');
  const due = Math.max(0, o.total_minor - o.paid_minor);
  const needsPrint = o.format !== 'ebook';
  const extra: Record<string, unknown> = {};

  switch (a.action) {
    case 'payment': {
      const add = Math.round(a.amount * 100);
      if (add <= 0) throw new HttpError(422, 'Enter the amount received');
      const paid = o.paid_minor + add;
      const status = paid >= o.total_minor ? 'paid' : 'partial';
      await q(
        `update preorders set paid_minor = $2, payment_status = $3, payment_method = $4, payment_ref = coalesce($5, payment_ref),
                paid_at = now(), paid_by = $6, status = case when status = 'new' then 'confirmed' else status end, updated_at = now() where id = $1`,
        [id, paid, status, a.method, a.ref || null, user.id]);
      await event(id, user.id, 'payment', { amount_minor: add, method: a.method, ref: a.ref, payment_status: status });
      break;
    }
    case 'undo_payment':
      await q(`update preorders set paid_minor = 0, payment_status = 'unpaid', paid_at = null, paid_by = null, updated_at = now() where id = $1`, [id]);
      await event(id, user.id, 'undo_payment', { was_minor: o.paid_minor });
      break;
    case 'no_delivery':
      await q(`update preorders set delivery_status = 'not_required', updated_at = now() where id = $1`, [id]);
      await event(id, user.id, 'no_delivery');
      break;
    case 'redx_areas':
      return NextResponse.json({ areas: o.district ? await redxAreas(o.district) : [] });
    case 'ship': {
      if (!needsPrint) throw new HttpError(422, 'eBook-only order: nothing to ship');
      if (o.courier_consignment_id) throw new HttpError(409, `Already booked with ${o.courier} (${o.tracking_code})`);
      if (!o.address) throw new HttpError(422, 'The order has no delivery address');
      const codMinor = a.cod !== undefined ? Math.round(a.cod * 100) : due;
      const booked = await bookParcel(a.courier, {
        invoice: `PO-${o.order_no}`, name: o.full_name, phone: o.phone, address: o.address, district: o.district,
        cod_taka: codMinor / 100, value_taka: o.total_minor / 100, weight_grams: a.weight_grams,
        note: a.note || `${o.book_title} x${o.quantity}`, redx_area_id: a.redx_area_id, redx_area_name: a.redx_area_name,
      });
      await q(
        `update preorders set courier = $2, courier_consignment_id = $3, tracking_code = $4, courier_status = $5, courier_response = $6,
                cod_minor = $7, delivery_status = 'booked', booked_at = now(), updated_at = now() where id = $1`,
        [id, a.courier, booked.consignment_id, booked.tracking_code, booked.status, JSON.stringify(booked.raw), codMinor]);
      await event(id, user.id, 'ship', { courier: a.courier, tracking: booked.tracking_code, cod_minor: codMinor });
      extra.tracking_url = trackingUrl(a.courier, booked.tracking_code);
      break;
    }
    case 'manual_ship': {
      if (!needsPrint) throw new HttpError(422, 'eBook-only order: nothing to ship');
      const codMinor = a.cod !== undefined ? Math.round(a.cod * 100) : due;
      await q(
        `update preorders set courier = $2, tracking_code = $3, cod_minor = $4, delivery_status = 'booked', booked_at = now(), updated_at = now() where id = $1`,
        [id, `manual:${a.courier_name}`, a.tracking, codMinor]);
      await event(id, user.id, 'manual_ship', { courier: a.courier_name, tracking: a.tracking });
      break;
    }
    case 'refresh_tracking': {
      if (!o.courier_consignment_id || !['steadfast', 'redx'].includes(o.courier)) throw new HttpError(400, 'No Steadfast/RedX parcel on this order');
      const raw = await courierStatus(o.courier, o.courier_consignment_id);
      const mapped = mapDeliveryStatus(raw);
      await q(
        `update preorders set courier_status = $2, delivery_status = $3,
                delivered_at = case when $3 = 'delivered' then coalesce(delivered_at, now()) else delivered_at end, updated_at = now() where id = $1`,
        [id, raw, mapped]);
      await event(id, user.id, 'tracking', { raw, mapped });
      break;
    }
    case 'send_digital': {
      const { order, url } = await issueDigitalAccess(id);
      const text = digitalMessage(order, url);
      if (a.via === 'email' || a.via === 'both') await emailDigital(order, url);
      if (a.via === 'whatsapp' || a.via === 'both') extra.whatsapp_url = whatsappLink(order.phone, text);
      extra.access_url = url;
      extra.message = text;
      await q(`update preorders set digital_sent_at = now(), digital_sent_via = $2, updated_at = now() where id = $1`, [id, a.via]);
      await event(id, user.id, 'send_digital', { via: a.via, email: a.via === 'email' || a.via === 'both' ? order.email : undefined });
      break;
    }
    case 'complete': {
      // COD parcels: the courier collects the money, so completing the delivery also settles payment.
      const cod = needsPrint && o.cod_minor > 0 && o.delivery_status !== 'pending';
      if (o.payment_status !== 'paid' && !cod) throw new HttpError(409, 'Payment not received yet. Record the payment first.');
      if (o.format !== 'print' && !o.digital_sent_at) throw new HttpError(409, 'Send the digital copy first (email or WhatsApp)');
      if (needsPrint && !['delivered', 'not_required', 'booked', 'in_transit'].includes(o.delivery_status)) {
        throw new HttpError(409, 'Ship the printed book first, or choose "No delivery needed"');
      }
      await q(
        `update preorders set status = 'fulfilled',
                delivery_status = case when delivery_status in ('booked','in_transit','pending') then 'delivered' else delivery_status end,
                delivered_at = coalesce(delivered_at, now()),
                payment_status = case when payment_status <> 'paid' and cod_minor > 0 then 'paid' else payment_status end,
                payment_method = case when payment_status <> 'paid' and cod_minor > 0 then 'cod' else payment_method end,
                paid_minor = case when payment_status <> 'paid' and cod_minor > 0 then paid_minor + cod_minor else paid_minor end,
                updated_at = now() where id = $1`, [id]);
      await event(id, user.id, 'complete');
      break;
    }
    case 'cancel':
      await q(`update preorders set status = 'cancelled', updated_at = now() where id = $1`, [id]);
      await event(id, user.id, 'cancel', { reason: a.reason });
      break;
    case 'reopen':
      await q(`update preorders set status = 'confirmed', updated_at = now() where id = $1`, [id]);
      await event(id, user.id, 'reopen');
      break;
  }
  const fresh = await one(`select ${ORDER_COLS}, courier_status, payment_method, payment_ref, paid_at, booked_at, delivered_at, digital_sent_via from preorders where id = $1`, [id]);
  return NextResponse.json({ order: { ...fresh, order_code: `PO-${fresh.order_no}`, tracking_url: trackingUrl(fresh.courier, fresh.tracking_code) }, ...extra });
});

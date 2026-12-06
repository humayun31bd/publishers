import { NextResponse } from 'next/server';
import { q } from '@/lib/db';
import { handle } from '@/lib/http';
import { authorize } from '@/lib/rbac';
import { couriersConfigured, trackingUrl } from '@/lib/couriers';

/** Staff order list: guest orders (Buy now + pre-orders) with payment and delivery state. */
export const GET = handle(async (req: Request) => {
  await authorize('orders', 'read');
  const u = new URL(req.url);
  const view = u.searchParams.get('view') || 'open';
  const search = (u.searchParams.get('q') || '').trim();
  const where: string[] = [];
  const args: unknown[] = [];
  if (view === 'unpaid') where.push(`payment_status in ('unpaid','partial') and status <> 'cancelled'`);
  else if (view === 'to_deliver') where.push(`payment_status = 'paid' and status <> 'fulfilled' and status <> 'cancelled'`);
  else if (view === 'shipping') where.push(`delivery_status in ('booked','in_transit')`);
  else if (view === 'done') where.push(`status = 'fulfilled'`);
  else if (view === 'cancelled') where.push(`status = 'cancelled'`);
  else if (view === 'open') where.push(`status not in ('fulfilled','cancelled')`);
  if (search) {
    args.push(`%${search}%`);
    where.push(`(full_name ilike $${args.length} or phone ilike $${args.length} or book_title ilike $${args.length} or ('PO-' || order_no) ilike $${args.length} or tracking_code ilike $${args.length})`);
  }
  const rows = await q(
    `select id, order_no, book_id, book_title, full_name, phone, email, quantity, format, district, address, note, status,
            payment_status, unit_price_minor, total_minor, paid_minor, payment_method, payment_ref, paid_at, source,
            delivery_status, courier, courier_consignment_id, tracking_code, courier_status, cod_minor, booked_at, delivered_at,
            digital_sent_at, digital_sent_via, created_at
       from preorders ${where.length ? 'where ' + where.join(' and ') : ''}
      order by created_at desc limit 300`,
    args,
  );
  const counts = (await q(
    `select count(*) filter (where status not in ('fulfilled','cancelled'))::int open,
            count(*) filter (where payment_status in ('unpaid','partial') and status <> 'cancelled')::int unpaid,
            count(*) filter (where payment_status = 'paid' and status not in ('fulfilled','cancelled'))::int to_deliver,
            count(*) filter (where delivery_status in ('booked','in_transit'))::int shipping,
            count(*) filter (where status = 'fulfilled')::int done,
            coalesce(sum(paid_minor),0)::bigint received_minor
       from preorders`,
  ))[0];
  return NextResponse.json({
    orders: rows.map((r) => ({ ...r, order_code: `PO-${r.order_no}`, tracking_url: trackingUrl(r.courier, r.tracking_code) })),
    counts,
    couriers: couriersConfigured(),
  });
});

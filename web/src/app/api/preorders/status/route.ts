import { NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { one } from '@/lib/db';
import { handle } from '@/lib/http';
import { trackingUrl } from '@/lib/couriers';

/**
 * Pre-order status for the support assistant (support.arggbd.com). Server-to-server only,
 * authenticated with SUPPORT_API_KEY. Returns no personal data: status, payment state and dates.
 */
const DELIVERY_DAYS = 3; // "delivery within 72 hours" after payment is confirmed

function keyOk(req: Request) {
  const want = process.env.SUPPORT_API_KEY || '';
  const got = req.headers.get('x-support-key') || '';
  return want.length >= 16 && got.length === want.length && timingSafeEqual(Buffer.from(got), Buffer.from(want));
}

export const GET = handle(async (req: Request) => {
  if (!keyOk(req)) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const raw = (new URL(req.url).searchParams.get('code') || '').trim();
  // Accept "PO-123", "po 123", "123" and Bangla digits.
  const digits = raw.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d))).replace(/\D/g, '');
  if (!digits || digits.length > 9) return NextResponse.json({ found: false });
  const o = await one(
    `select order_no, book_title, quantity, format, status, payment_status, delivery_status, courier, tracking_code,
            created_at, paid_at, booked_at, delivered_at, digital_sent_at, total_minor, paid_minor
       from preorders where order_no = $1`, [Number(digits)]);
  if (!o) return NextResponse.json({ found: false });
  const base = o.paid_at ?? null;
  const expected = o.delivered_at ? null : base ? new Date(new Date(base).getTime() + DELIVERY_DAYS * 86400_000) : null;
  return NextResponse.json({
    found: true,
    order_code: `PO-${o.order_no}`,
    book_title: o.book_title,
    quantity: o.quantity,
    format: o.format,
    order_status: o.status,
    payment_status: o.payment_status,
    amount_due_taka: Math.max(0, (o.total_minor - o.paid_minor) / 100),
    delivery_status: o.delivery_status,
    ordered_at: o.created_at,
    paid_at: o.paid_at,
    shipped_at: o.booked_at,
    delivered_at: o.delivered_at,
    digital_sent_at: o.digital_sent_at,
    expected_delivery_date: expected,
    delivery_rule: `Delivery within ${DELIVERY_DAYS * 24} hours after payment is confirmed`,
    courier: o.courier?.replace('manual:', '') ?? null,
    tracking_code: o.tracking_code,
    tracking_url: trackingUrl(o.courier, o.tracking_code),
  });
});

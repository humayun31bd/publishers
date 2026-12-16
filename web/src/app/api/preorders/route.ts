import { NextResponse } from 'next/server';
import { z } from 'zod';
import { one } from '@/lib/db';
import { handle } from '@/lib/http';
import { rateLimit } from '@/lib/rate-limit';

const opt = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);

const PreOrder = z.object({
  book_id: z.string().uuid().optional().nullable(),
  book_title: z.string().trim().min(1).max(300),
  full_name: z.string().trim().min(2).max(120),
  phone: z.string().trim().regex(/^\+?[0-9\s-]{8,20}$/, 'Invalid phone'),
  email: z.string().trim().email().max(200).optional().or(z.literal('')).transform((v) => v || null),
  quantity: z.coerce.number().int().min(1).max(100).default(1),
  format: z.enum(['print', 'ebook', 'both']).default('print'),
  district: z.string().trim().min(2).max(80),
  address: z.string().trim().min(5, 'Delivery address required').max(500),
  note: opt(1000),
  website: z.string().optional(), // honeypot, must stay empty
  source: z.enum(['preorder', 'buy_now']).default('preorder'),
});

export const POST = handle(async (req: Request) => {
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'local';
  if (!rateLimit(`preorder:${ip}`, 5, 10 * 60_000)) return NextResponse.json({ error: 'Too many requests, please try later' }, { status: 429 });
  const d = PreOrder.parse(await req.json());
  if (d.website) return NextResponse.json({ ok: true }); // silently drop bots
  let bookId = d.book_id ?? null;
  const book = bookId ? await one<{ price_minor: number; print_price_minor: number | null }>('select price_minor, print_price_minor from books where id = $1', [bookId]) : null;
  if (!book) bookId = null;
  // Price always comes from the database, never from the browser.
  // Ebook uses the ebook price; print / both use the printed copy price.
  const unit = (d.format === 'ebook' ? book?.price_minor : book?.print_price_minor ?? book?.price_minor) ?? 0;
  const total = unit * d.quantity;
  const delivery = d.format === 'ebook' ? 'not_required' : 'pending';
  const row = await one<{ id: string; order_no: string; created_at: string; book_title: string }>(
    `insert into preorders (book_id, book_title, full_name, phone, email, quantity, format, district, address, note, ip,
                            unit_price_minor, total_minor, source, delivery_status)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) returning id, order_no, created_at, book_title`,
    [bookId, d.book_title, d.full_name, d.phone, d.email, d.quantity, d.format, d.district, d.address, d.note, ip, unit, total, d.source, delivery],
  );
  return NextResponse.json(
    { ok: true, id: row!.id, order_no: `PO-${row!.order_no}`, created_at: row!.created_at, book_title: row!.book_title, quantity: d.quantity, total_minor: total, payment_status: 'unpaid', delivery_hours: 72 },
    { status: 201 },
  );
});

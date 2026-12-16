import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { q, tx } from '@/lib/db';
import { handle } from '@/lib/http';
import { audit, authorize } from '@/lib/rbac';
import { rateLimit } from '@/lib/rate-limit';
import { HttpError } from '@/lib/auth';
import { FIELDS, MAX_ROWS, cleanRow, fetchSheet, parseCsv, serviceAccount, suggestMapping, type CleanRow, type Mapping } from '@/lib/sheet-import';

/** Import settings shown to staff (service account e-mail they must share the sheet with). */
export const GET = handle(async () => {
  await authorize('orders', 'create');
  return NextResponse.json({ service_account: serviceAccount()?.email ?? null, fields: FIELDS.map(({ key, label, required }) => ({ key, label, required: !!required })), max_rows: MAX_ROWS });
});

const Preview = z.object({
  action: z.literal('preview'),
  sheet_url: z.string().max(500).optional(),
  mode: z.enum(['auto', 'private', 'public']).default('auto'),
  csv: z.string().max(5 * 1024 * 1024).optional(),
  header_row: z.coerce.number().int().min(1).max(50).default(1),
});
const Run = z.object({
  action: z.enum(['validate', 'commit']),
  source: z.enum(['google_sheet', 'csv']),
  sheet_id: z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/).nullable().optional(),
  rows: z.array(z.array(z.string().max(5000)).max(200)).max(MAX_ROWS),
  first_row_no: z.number().int().min(1).default(2),
  mapping: z.record(z.enum(FIELDS.map((f) => f.key) as [string, ...string[]]), z.number().int().min(0).max(199)),
  default_format: z.enum(['print', 'ebook', 'both']).optional(),
});

type Prepared = { row: CleanRow; book_id: string | null; unit_minor: number; total_minor: number; duplicate: boolean };

async function prepare(d: z.infer<typeof Run>) {
  for (const f of FIELDS) if (f.required && d.mapping[f.key] === undefined) throw new HttpError(400, `Map a column to "${f.label}"`);
  const sheetKey = d.sheet_id || 'csv';
  const errors: { row: number; errors: string[] }[] = [];
  const clean: CleanRow[] = [];
  const seen = new Set<string>();
  let dupInFile = 0;
  d.rows.forEach((cells, i) => {
    const r = cleanRow(cells, d.mapping as Mapping, d.first_row_no + i, sheetKey);
    if (!r.ok) return void errors.push({ row: r.row, errors: r.errors });
    if (d.default_format && d.mapping.format === undefined) r.row.format = d.default_format;
    if (seen.has(r.row.import_ref)) { dupInFile++; return; }
    seen.add(r.row.import_ref);
    clean.push(r.row);
  });
  const titles = [...new Set(clean.map((r) => r.book_title.toLowerCase()))];
  const books = titles.length ? await q<{ id: string; t: string; price_minor: number; print_price_minor: number | null }>(`select distinct on (lower(title)) id, lower(title) t, price_minor, print_price_minor from books where lower(title) = any($1) order by lower(title), created_at desc`, [titles]) : [];
  const byTitle = new Map(books.map((b) => [b.t, b]));
  const existing = new Set(clean.length ? (await q<{ import_ref: string }>('select import_ref from preorders where import_ref = any($1)', [clean.map((r) => r.import_ref)])).map((r) => r.import_ref) : []);
  const prepared: Prepared[] = clean.map((row) => {
    const b = byTitle.get(row.book_title.toLowerCase());
    const unit = (row.format === 'ebook' ? b?.price_minor : b?.print_price_minor ?? b?.price_minor) ?? 0;
    return { row, book_id: b?.id ?? null, unit_minor: row.total_minor !== null ? Math.round(row.total_minor / row.quantity) : unit, total_minor: row.total_minor ?? unit * row.quantity, duplicate: existing.has(row.import_ref) };
  });
  const unmatched = [...new Set(prepared.filter((p) => !p.book_id).map((p) => p.row.book_title))].slice(0, 50);
  return { prepared, errors, dupInFile, unmatched };
}

export const POST = handle(async (req: Request) => {
  const { user } = await authorize('orders', 'create');
  if (!rateLimit(`order-import:${user.id}`, 30, 10 * 60_000)) throw new HttpError(429, 'Too many import requests, wait a few minutes');
  const body = await req.json();

  if (body?.action === 'preview') {
    const p = Preview.parse(body);
    let rows: string[][];
    let sheet_id: string | null = null;
    let via: string;
    if (p.sheet_url) { const s = await fetchSheet(p.sheet_url, p.mode); rows = s.rows; sheet_id = s.id; via = s.via; }
    else if (p.csv) { rows = parseCsv(p.csv); via = 'csv'; }
    else throw new HttpError(400, 'Paste a Google Sheet link or choose a CSV file');
    const headers = (rows[p.header_row - 1] ?? []).map((h) => h.trim()).slice(0, 200);
    const data = rows.slice(p.header_row).map((r) => r.slice(0, 200));
    if (!headers.length) throw new HttpError(400, 'Sheet is empty');
    if (data.length > MAX_ROWS) throw new HttpError(413, `Too many rows (${data.length}). Max ${MAX_ROWS} per import, split the sheet.`);
    return NextResponse.json({ source: sheet_id ? 'google_sheet' : 'csv', sheet_id, via, headers, rows: data, first_row_no: p.header_row + 1, mapping: suggestMapping(headers) });
  }

  const d = Run.parse(body);
  const { prepared, errors, dupInFile, unmatched } = await prepare(d);
  const fresh = prepared.filter((p) => !p.duplicate);
  const summary = { total: d.rows.length, ready: fresh.length, duplicates: prepared.length - fresh.length + dupInFile, invalid: errors.length, unmatched_books: unmatched };

  if (d.action === 'validate') {
    return NextResponse.json({ ...summary, errors: errors.slice(0, 200), sample: fresh.slice(0, 10).map((p) => ({ ...p.row, book_matched: !!p.book_id, total_minor: p.total_minor })) });
  }

  const batch = randomUUID();
  const imported = await tx(async (c) => {
    let n = 0;
    for (const p of fresh) {
      const r = p.row;
      const paid = Math.min(r.paid_minor, p.total_minor || r.paid_minor);
      const payStatus = paid <= 0 ? 'unpaid' : paid >= p.total_minor ? 'paid' : 'partial';
      const res = await c.query(
        `insert into preorders (book_id, book_title, full_name, phone, email, quantity, format, district, address, note,
                                unit_price_minor, total_minor, paid_minor, payment_status, payment_method, payment_ref, paid_at, paid_by,
                                source, delivery_status, import_ref, import_batch, created_at)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,'import',$19,$20,$21,coalesce($22::timestamptz, now()))
         on conflict (import_ref) where import_ref is not null do nothing returning id`,
        [p.book_id, r.book_title, r.full_name, r.phone, r.email, r.quantity, r.format, r.district, r.address, r.note,
          p.unit_minor, p.total_minor, paid, payStatus, paid > 0 ? (r.payment_method ?? 'other') : r.payment_method, r.payment_ref,
          paid > 0 ? new Date() : null, paid > 0 ? user.id : null, r.format === 'ebook' ? 'not_required' : 'pending', r.import_ref, batch, r.created_at],
      );
      if (res.rowCount) {
        n++;
        await c.query('insert into order_events (order_id, actor_id, action, data) values ($1,$2,$3,$4)', [res.rows[0].id, user.id, 'imported', JSON.stringify({ batch, sheet_row: r.row, source: d.source })]);
      }
    }
    await c.query(
      `insert into order_imports (id, user_id, source, sheet_id, mapping, total_rows, imported, skipped, failed) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [batch, user.id, d.source, d.sheet_id ?? null, JSON.stringify(d.mapping), d.rows.length, n, summary.duplicates + (fresh.length - n), errors.length],
    );
    return n;
  });
  await audit(user.id, 'orders.import', 'order_imports', batch, { ...summary, imported, sheet_id: d.sheet_id ?? null });
  return NextResponse.json({ ...summary, imported, batch, errors: errors.slice(0, 200) });
});

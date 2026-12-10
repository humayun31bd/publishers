import { createHash, createSign } from 'node:crypto';
import { HttpError } from './auth';

/**
 * Google Sheets / CSV order import.
 * Security:
 *  - Only docs.google.com/spreadsheets URLs are accepted; the fetch URL is rebuilt from the
 *    extracted sheet id (never the raw user URL), so the server cannot be pointed elsewhere (SSRF).
 *  - Private sheets are read with a read-only service account (scope spreadsheets.readonly).
 *  - Size, row and time limits on every download.
 */

export const MAX_ROWS = 2000;
const MAX_BYTES = 5 * 1024 * 1024;
const TIMEOUT_MS = 15_000;

export type ImportField =
  | 'full_name' | 'phone' | 'book_title' | 'email' | 'quantity' | 'format' | 'district' | 'address'
  | 'note' | 'total' | 'paid' | 'payment_method' | 'payment_ref' | 'order_date' | 'external_id';

export const FIELDS: { key: ImportField; label: string; required?: boolean; aliases: string[] }[] = [
  { key: 'full_name', label: 'Customer name', required: true, aliases: ['name', 'full name', 'customer', 'customer name', 'নাম', 'buyer'] },
  { key: 'phone', label: 'Phone', required: true, aliases: ['phone', 'mobile', 'phone number', 'mobile number', 'contact', 'মোবাইল', 'ফোন', 'whatsapp'] },
  { key: 'book_title', label: 'Book', required: true, aliases: ['book', 'book title', 'title', 'book name', 'product', 'বই', 'বইয়ের নাম'] },
  { key: 'email', label: 'E-mail', aliases: ['email', 'e-mail', 'email address', 'mail', 'ইমেইল'] },
  { key: 'quantity', label: 'Quantity', aliases: ['quantity', 'qty', 'copies', 'copy', 'পরিমাণ', 'কপি'] },
  { key: 'format', label: 'Format (print/ebook/both)', aliases: ['format', 'type', 'edition', 'version', 'ধরন'] },
  { key: 'district', label: 'District', aliases: ['district', 'city', 'zilla', 'জেলা'] },
  { key: 'address', label: 'Address', aliases: ['address', 'delivery address', 'full address', 'ঠিকানা'] },
  { key: 'note', label: 'Note', aliases: ['note', 'notes', 'comment', 'comments', 'remarks', 'মন্তব্য'] },
  { key: 'total', label: 'Total (taka)', aliases: ['total', 'amount', 'price', 'total amount', 'মূল্য', 'টাকা'] },
  { key: 'paid', label: 'Paid (taka)', aliases: ['paid', 'paid amount', 'advance', 'received', 'পরিশোধ'] },
  { key: 'payment_method', label: 'Payment method', aliases: ['payment method', 'method', 'payment', 'pay via', 'gateway'] },
  { key: 'payment_ref', label: 'Payment ref / TrxID', aliases: ['trxid', 'trx id', 'transaction id', 'transaction', 'reference', 'payment ref', 'ref'] },
  { key: 'order_date', label: 'Order date', aliases: ['timestamp', 'date', 'order date', 'created', 'created at', 'তারিখ'] },
  { key: 'external_id', label: 'Sheet order ID', aliases: ['id', 'order id', 'order no', 'order number', 'serial', 'sl'] },
];

export type Mapping = Partial<Record<ImportField, number>>; // field -> column index

const norm = (s: string) => s.toLowerCase().replace(/[_\-.:]+/g, ' ').replace(/\s+/g, ' ').trim();

/** Best-guess column for every field from header names (exact alias, then contains). */
export function suggestMapping(headers: string[]): Mapping {
  const h = headers.map(norm);
  const used = new Set<number>();
  const out: Mapping = {};
  for (const pass of ['exact', 'contains'] as const) {
    for (const f of FIELDS) {
      if (out[f.key] !== undefined) continue;
      const idx = h.findIndex((col, i) => !used.has(i) && col && f.aliases.some((a) => (pass === 'exact' ? col === a : col.includes(a) && a.length > 2)));
      if (idx >= 0) { out[f.key] = idx; used.add(idx); }
    }
  }
  return out;
}

/** RFC 4180 CSV parser (quotes, escaped quotes, CRLF, newlines in cells). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

/** Extracts spreadsheet id + tab gid from a Google Sheets URL. Rejects anything else. */
export function parseSheetUrl(raw: string): { id: string; gid: string | null } {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { throw new HttpError(400, 'Not a valid URL'); }
  if (u.protocol !== 'https:' || u.hostname !== 'docs.google.com') throw new HttpError(400, 'Only https://docs.google.com/spreadsheets links are allowed');
  const m = u.pathname.match(/^\/spreadsheets\/d\/([a-zA-Z0-9_-]{20,100})(\/|$)/);
  if (!m) throw new HttpError(400, 'Not a Google Sheets link');
  const gid = u.searchParams.get('gid') ?? u.hash.match(/gid=(\d+)/)?.[1] ?? null;
  return { id: m[1], gid: gid && /^\d{1,12}$/.test(gid) ? gid : null };
}

async function limitedText(r: Response): Promise<string> {
  const len = Number(r.headers.get('content-length') || 0);
  if (len > MAX_BYTES) throw new HttpError(413, 'Sheet is too large (max 5 MB)');
  const reader = r.body?.getReader();
  if (!reader) return '';
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BYTES) { await reader.cancel(); throw new HttpError(413, 'Sheet is too large (max 5 MB)'); }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString('utf8');
}

// ---------- Service account (private sheets) ----------

export function serviceAccount() {
  const email = process.env.GOOGLE_SA_EMAIL?.trim();
  const key = process.env.GOOGLE_SA_PRIVATE_KEY?.replace(/\\n/g, '\n').trim();
  return email && key ? { email, key } : null;
}

let tokenCache: { token: string; exp: number } | null = null;
async function accessToken(): Promise<string> {
  const sa = serviceAccount();
  if (!sa) throw new HttpError(400, 'Private sheet access is not configured (GOOGLE_SA_EMAIL / GOOGLE_SA_PRIVATE_KEY)');
  if (tokenCache && tokenCache.exp > Date.now() + 60_000) return tokenCache.token;
  const now = Math.floor(Date.now() / 1000);
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({
    iss: sa.email, scope: 'https://www.googleapis.com/auth/spreadsheets.readonly',
    aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600,
  })}`;
  const sig = createSign('RSA-SHA256').update(unsigned).sign(sa.key).toString('base64url');
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${sig}` }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new HttpError(502, 'Google sign-in for the service account failed');
  tokenCache = { token: j.access_token, exp: Date.now() + (j.expires_in ?? 3600) * 1000 };
  return tokenCache.token;
}

async function fetchPrivate(id: string, gid: string | null): Promise<string[][]> {
  const token = await accessToken();
  const h = { authorization: `Bearer ${token}` };
  const meta = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${id}?fields=sheets.properties(sheetId,title)`, { headers: h, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (meta.status === 403 || meta.status === 404) throw new HttpError(403, `Sheet not shared with ${serviceAccount()!.email}. Share it as Viewer and try again.`);
  if (!meta.ok) throw new HttpError(502, `Google Sheets error (${meta.status})`);
  const sheets: { properties: { sheetId: number; title: string } }[] = (await meta.json()).sheets ?? [];
  const tab = (gid && sheets.find((s) => String(s.properties.sheetId) === gid)) || sheets[0];
  if (!tab) throw new HttpError(404, 'Sheet has no tabs');
  const range = encodeURIComponent(`'${tab.properties.title.replace(/'/g, "''")}'`);
  const r = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${id}/values/${range}?valueRenderOption=FORMATTED_VALUE`, { headers: h, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!r.ok) throw new HttpError(502, `Google Sheets error (${r.status})`);
  const j = JSON.parse(await limitedText(r));
  return ((j.values ?? []) as unknown[][]).map((row) => row.map((c) => String(c ?? ''))).filter((r) => r.some((c) => c.trim() !== ''));
}

async function fetchPublic(id: string, gid: string | null): Promise<string[][]> {
  const url = `https://docs.google.com/spreadsheets/d/${id}/export?format=csv${gid ? `&gid=${gid}` : ''}`;
  const r = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(TIMEOUT_MS) });
  const host = new URL(r.url).hostname;
  if (!(host === 'docs.google.com' || host.endsWith('.googleusercontent.com'))) throw new HttpError(502, 'Unexpected redirect from Google');
  const type = r.headers.get('content-type') || '';
  if (!r.ok || type.includes('text/html')) throw new HttpError(403, 'Sheet is private. Share it with the service account, or set "Anyone with the link: Viewer".');
  return parseCsv(await limitedText(r));
}

/** Reads a Google Sheet. Uses the service account when configured, falling back to the public CSV export. */
export async function fetchSheet(rawUrl: string, mode: 'auto' | 'private' | 'public' = 'auto') {
  const { id, gid } = parseSheetUrl(rawUrl);
  if (mode === 'private' || (mode === 'auto' && serviceAccount())) {
    try { return { id, rows: await fetchPrivate(id, gid), via: 'service_account' as const }; }
    catch (e) { if (mode === 'private') throw e; }
  }
  return { id, rows: await fetchPublic(id, gid), via: 'public_link' as const };
}

// ---------- Row normalisation ----------

const money = (v: string) => {
  const n = Number(v.replace(/[৳,\s]|tk|bdt|taka/gi, '').replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d))));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
};
export function normFormat(v: string): 'print' | 'ebook' | 'both' | null {
  const s = v.toLowerCase();
  if (!s.trim()) return null;
  const digital = /e-?book|pdf|digital|online|soft|ই-?বুক|ডিজিটাল/.test(s);
  const print = /print|hard|paper|physical|book copy|ছাপা|প্রিন্ট|হার্ড/.test(s);
  if (/both|উভয়|দুটো/.test(s) || (digital && print)) return 'both';
  return digital ? 'ebook' : print ? 'print' : null;
}
export function normPhone(v: string) {
  const d = v.replace(/[০-৯]/g, (c) => String('০১২৩৪৫৬৭৮৯'.indexOf(c))).replace(/[^\d+]/g, '');
  if (/^1\d{9}$/.test(d)) return '0' + d; // sheet dropped the leading 0
  return d;
}
export function normMethod(v: string) {
  const s = v.toLowerCase();
  for (const m of ['bkash', 'nagad', 'bank', 'cash', 'cod'] as const) if (s.includes(m)) return m;
  if (/বিকাশ/.test(s)) return 'bkash';
  if (/নগদ/.test(s)) return 'nagad';
  return s.trim() ? 'other' : null;
}

export type CleanRow = {
  row: number; full_name: string; phone: string; book_title: string; email: string | null; quantity: number;
  format: 'print' | 'ebook' | 'both'; district: string | null; address: string | null; note: string | null;
  total_minor: number | null; paid_minor: number; payment_method: string | null; payment_ref: string | null;
  created_at: string | null; import_ref: string;
};

/** Validates one sheet row against the mapping. Returns a clean row or a list of problems. */
export function cleanRow(cells: string[], m: Mapping, rowNo: number, sheetKey: string): { ok: true; row: CleanRow } | { ok: false; row: number; errors: string[] } {
  const g = (f: ImportField) => (m[f] !== undefined ? String(cells[m[f]!] ?? '').trim() : '');
  const errors: string[] = [];
  const full_name = g('full_name').slice(0, 120);
  const phone = normPhone(g('phone'));
  const book_title = g('book_title').slice(0, 300);
  if (full_name.length < 2) errors.push('name missing');
  if (!/^\+?\d{8,15}$/.test(phone)) errors.push(`bad phone "${g('phone')}"`);
  if (!book_title) errors.push('book missing');
  const emailRaw = g('email');
  const email = emailRaw && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailRaw) ? emailRaw.slice(0, 200).toLowerCase() : null;
  if (emailRaw && !email) errors.push(`bad e-mail "${emailRaw}"`);
  const qRaw = g('quantity');
  const quantity = qRaw ? Number(qRaw.replace(/[০-৯]/g, (c) => String('০১২৩৪৫৬৭৮৯'.indexOf(c)))) : 1;
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) errors.push(`bad quantity "${qRaw}"`);
  const format = normFormat(g('format')) ?? 'print';
  const total_minor = g('total') ? money(g('total')) : null;
  if (g('total') && total_minor === null) errors.push(`bad total "${g('total')}"`);
  const paid_minor = g('paid') ? money(g('paid')) : 0;
  if (paid_minor === null) errors.push(`bad paid "${g('paid')}"`);
  let created_at: string | null = null;
  if (g('order_date')) {
    const d = new Date(g('order_date'));
    if (!isNaN(d.getTime()) && d.getFullYear() > 2000 && d.getTime() < Date.now() + 86400000) created_at = d.toISOString();
  }
  if (errors.length) return { ok: false, row: rowNo, errors };
  const ext = g('external_id');
  const fingerprint = ext ? `${sheetKey}|id|${ext}` : `${sheetKey}|${phone}|${book_title.toLowerCase()}|${quantity}|${format}|${g('order_date')}`;
  return {
    ok: true,
    row: {
      row: rowNo, full_name, phone, book_title, email, quantity: quantity as number, format,
      district: g('district').slice(0, 80) || null, address: g('address').slice(0, 500) || null, note: g('note').slice(0, 1000) || null,
      total_minor, paid_minor: paid_minor as number, payment_method: normMethod(g('payment_method')), payment_ref: g('payment_ref').slice(0, 120) || null,
      created_at, import_ref: createHash('sha256').update(fingerprint).digest('hex'),
    },
  };
}

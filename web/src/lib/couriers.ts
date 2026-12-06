/**
 * Courier integrations for book delivery (Bangladesh).
 *
 *  steadfast  Steadfast Courier (packzy) API. Env: STEADFAST_API_KEY, STEADFAST_SECRET_KEY
 *  redx       RedX open API.                 Env: REDX_API_TOKEN, optional REDX_BASE_URL (sandbox)
 *  manual     Any other courier (Pathao, Sundarban, SA Paribahan...): staff types the tracking number.
 *
 * Every call is server-side only. Keys never reach the browser.
 */
import { HttpError } from './auth';

export type CourierId = 'steadfast' | 'redx';
export type Parcel = {
  invoice: string;           // our order number, e.g. PO-100023
  name: string;
  phone: string;
  address: string;
  district?: string | null;
  cod_taka: number;          // cash to collect on delivery (0 when prepaid)
  value_taka: number;        // declared parcel value
  weight_grams: number;
  note?: string | null;
  redx_area_id?: number | null;
  redx_area_name?: string | null;
};
export type Booked = { consignment_id: string; tracking_code: string; status: string; raw: unknown };

const STEADFAST = 'https://portal.packzy.com/api/v1';
const REDX = () => (process.env.REDX_BASE_URL || 'https://openapi.redx.com.bd/v1.0.0-beta').replace(/\/$/, '');

export function couriersConfigured() {
  return {
    steadfast: !!(process.env.STEADFAST_API_KEY && process.env.STEADFAST_SECRET_KEY),
    redx: !!process.env.REDX_API_TOKEN,
  };
}

/** Local BD mobile in 11-digit form (01XXXXXXXXX), which both couriers require. */
export function bdPhone(raw: string) {
  const d = raw.replace(/\D/g, '');
  const local = d.startsWith('880') ? '0' + d.slice(3) : d;
  if (!/^01[3-9]\d{8}$/.test(local)) throw new HttpError(422, 'Customer phone must be a Bangladeshi mobile number (01XXXXXXXXX)');
  return local;
}

export function trackingUrl(courier: string | null, code: string | null) {
  if (!courier || !code) return null;
  if (courier === 'steadfast') return `https://steadfast.com.bd/t/${encodeURIComponent(code)}`;
  if (courier === 'redx') return `https://redx.com.bd/track-parcel/?trackingId=${encodeURIComponent(code)}`;
  return null;
}

async function call(url: string, init: RequestInit) {
  let res: Response;
  try {
    res = await fetch(url, { ...init, signal: AbortSignal.timeout(20_000), cache: 'no-store' });
  } catch (e) {
    throw new HttpError(502, `Courier unreachable: ${(e as Error).message}`);
  }
  const text = await res.text();
  let body: any = null;
  try { body = JSON.parse(text); } catch { body = { raw: text.slice(0, 500) }; }
  if (!res.ok) throw new HttpError(502, `Courier error ${res.status}: ${body?.message || body?.error || text.slice(0, 200)}`);
  return body;
}

// ------------------------------------------------------------------ Steadfast
function sfHeaders() {
  if (!couriersConfigured().steadfast) throw new HttpError(503, 'Steadfast is not configured (STEADFAST_API_KEY, STEADFAST_SECRET_KEY)');
  return { 'Api-Key': process.env.STEADFAST_API_KEY!, 'Secret-Key': process.env.STEADFAST_SECRET_KEY!, 'Content-Type': 'application/json' };
}

async function steadfastCreate(p: Parcel): Promise<Booked> {
  const body = await call(`${STEADFAST}/create_order`, {
    method: 'POST',
    headers: sfHeaders(),
    body: JSON.stringify({
      invoice: p.invoice,
      recipient_name: p.name.slice(0, 100),
      recipient_phone: bdPhone(p.phone),
      recipient_address: [p.address, p.district].filter(Boolean).join(', ').slice(0, 250),
      cod_amount: Math.max(0, Math.round(p.cod_taka)),
      note: (p.note || '').slice(0, 200),
    }),
  });
  const c = body?.consignment;
  if (!c?.consignment_id) throw new HttpError(502, `Steadfast did not accept the parcel: ${body?.message || JSON.stringify(body).slice(0, 200)}`);
  return { consignment_id: String(c.consignment_id), tracking_code: String(c.tracking_code), status: String(c.status || 'in_review'), raw: body };
}

async function steadfastStatus(consignmentId: string) {
  const body = await call(`${STEADFAST}/status_by_cid/${encodeURIComponent(consignmentId)}`, { headers: sfHeaders() });
  return String(body?.delivery_status || 'unknown');
}

// ------------------------------------------------------------------ RedX
function rxHeaders() {
  if (!couriersConfigured().redx) throw new HttpError(503, 'RedX is not configured (REDX_API_TOKEN)');
  return { 'API-ACCESS-TOKEN': `Bearer ${process.env.REDX_API_TOKEN}`, 'Content-Type': 'application/json' };
}

/** RedX needs a delivery area. Pick the first area of the customer's district unless staff chose one. */
export async function redxAreas(district: string) {
  const body = await call(`${REDX()}/areas?district_name=${encodeURIComponent(district)}`, { headers: rxHeaders() });
  return ((body?.areas || []) as { id: number; name: string; district_name?: string }[]).map((a) => ({ id: a.id, name: a.name }));
}

async function redxCreate(p: Parcel): Promise<Booked> {
  let areaId = p.redx_area_id ?? null;
  let areaName = p.redx_area_name ?? null;
  if (!areaId) {
    const areas = p.district ? await redxAreas(p.district) : [];
    if (!areas.length) throw new HttpError(422, 'Choose a RedX delivery area for this district');
    areaId = areas[0].id; areaName = areas[0].name;
  }
  const body = await call(`${REDX()}/parcel`, {
    method: 'POST',
    headers: rxHeaders(),
    body: JSON.stringify({
      customer_name: p.name.slice(0, 100),
      customer_phone: bdPhone(p.phone),
      delivery_area: areaName,
      delivery_area_id: areaId,
      customer_address: p.address.slice(0, 250),
      merchant_invoice_id: p.invoice,
      cash_collection_amount: String(Math.max(0, Math.round(p.cod_taka))),
      parcel_weight: Math.max(1, Math.round(p.weight_grams)),
      instruction: (p.note || '').slice(0, 200),
      value: Math.max(0, Math.round(p.value_taka)),
    }),
  });
  if (!body?.tracking_id) throw new HttpError(502, `RedX did not accept the parcel: ${body?.message || JSON.stringify(body).slice(0, 200)}`);
  return { consignment_id: String(body.tracking_id), tracking_code: String(body.tracking_id), status: 'pickup-pending', raw: body };
}

async function redxStatus(trackingId: string) {
  const body = await call(`${REDX()}/parcel/info/${encodeURIComponent(trackingId)}`, { headers: rxHeaders() });
  return String(body?.parcel?.status || 'unknown');
}

// ------------------------------------------------------------------ common
export async function bookParcel(courier: CourierId, p: Parcel) {
  return courier === 'steadfast' ? steadfastCreate(p) : redxCreate(p);
}

export async function courierStatus(courier: string, consignmentId: string) {
  if (courier === 'steadfast') return steadfastStatus(consignmentId);
  if (courier === 'redx') return redxStatus(consignmentId);
  throw new HttpError(400, 'Status refresh works for Steadfast and RedX only');
}

/** Map a courier's own status words onto our delivery_status. */
export function mapDeliveryStatus(raw: string): 'booked' | 'in_transit' | 'delivered' | 'returned' | 'cancelled' {
  const s = raw.toLowerCase();
  if (/(^|_|-)delivered|delivered_approval_pending|partial_delivered/.test(s) && !/undelivered/.test(s)) return 'delivered';
  if (/return|undelivered/.test(s)) return 'returned';
  if (/cancel/.test(s)) return 'cancelled';
  if (/pending|in_review|hold|unknown|pickup/.test(s) && !/delivery-in-progress/.test(s)) return 'booked';
  return 'in_transit';
}

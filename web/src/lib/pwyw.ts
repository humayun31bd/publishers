/**
 * Pay-what-you-want ebook campaign.
 * Until end of 5 Jan 2027 (Asia/Dhaka, UTC+6) a reader may pay ANY amount (including 0) for the full ebook.
 * Override with env PWYW_UNTIL (ISO timestamp). Set PWYW_UNTIL=off to disable.
 */
const DEFAULT_UNTIL = '2027-01-06T00:00:00+06:00';
/** SSLCommerz rejects tiny amounts. Paid amounts between 0 and this are refused (0 itself is allowed = free claim). */
export const GATEWAY_MIN_MINOR = 1000; // 10 BDT

export function pwywUntil(): Date | null {
  const v = process.env.PWYW_UNTIL ?? DEFAULT_UNTIL;
  if (v === 'off') return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
}

export function pwywActive(now = new Date()) {
  const u = pwywUntil();
  return !!u && now < u;
}

/** Splits a total across items proportionally to list price (sum always equals total). */
export function splitAmount(total: number, prices: number[]): number[] {
  const sum = prices.reduce((a, b) => a + b, 0);
  if (!prices.length) return [];
  const out = prices.map((p) => (sum ? Math.floor((total * p) / sum) : Math.floor(total / prices.length)));
  out[out.length - 1] += total - out.reduce((a, b) => a + b, 0);
  return out;
}

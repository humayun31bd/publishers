import { createHash } from 'node:crypto';

const sandbox = () => process.env.SSLCZ_SANDBOX !== 'false';
const base = () => process.env.SSLCZ_BASE_OVERRIDE || (sandbox() ? 'https://sandbox.sslcommerz.com' : 'https://securepay.sslcommerz.com');
const creds = () => ({ store_id: process.env.SSLCZ_STORE_ID || 'testbox', store_passwd: process.env.SSLCZ_STORE_PASSWORD || 'qwerty' });

export type InitInput = {
  tranId: string; amountMinor: number; currency: string;
  customer: { name: string; email: string; phone?: string };
  productName: string; successUrl: string; failUrl: string; cancelUrl: string; ipnUrl: string;
};

export async function initSession(i: InitInput): Promise<{ gatewayUrl: string } | { error: string }> {
  const body = new URLSearchParams({
    ...creds(),
    total_amount: (i.amountMinor / 100).toFixed(2),
    currency: i.currency,
    tran_id: i.tranId,
    success_url: i.successUrl, fail_url: i.failUrl, cancel_url: i.cancelUrl, ipn_url: i.ipnUrl,
    cus_name: i.customer.name || 'Reader', cus_email: i.customer.email, cus_phone: i.customer.phone || '01700000000',
    cus_add1: 'Dhaka', cus_city: 'Dhaka', cus_country: 'Bangladesh',
    shipping_method: 'NO', product_name: i.productName.slice(0, 250), product_category: 'ebook', product_profile: 'non-physical-goods',
  });
  const res = await fetch(`${base()}/gwprocess/v4/api.php`, { method: 'POST', body });
  const json = (await res.json().catch(() => ({}))) as Record<string, string>;
  if (json.status === 'SUCCESS' && json.GatewayPageURL) return { gatewayUrl: json.GatewayPageURL };
  return { error: json.failedreason || 'Gateway init failed' };
}

/** Server-to-server validation. Never trust the browser redirect alone. */
export async function validate(valId: string) {
  const { store_id, store_passwd } = creds();
  const url = `${base()}/validator/api/validationserverAPI.php?val_id=${encodeURIComponent(valId)}&store_id=${store_id}&store_passwd=${store_passwd}&format=json`;
  const res = await fetch(url);
  return (await res.json()) as { status: string; tran_id: string; amount: string; currency: string; [k: string]: unknown };
}

/** Verifies the verify_sign/verify_key hash sent with IPN payloads. */
export function verifyIpnSignature(p: Record<string, string>) {
  if (!p.verify_key || !p.verify_sign) return false;
  const keys = p.verify_key.split(',');
  const data: Record<string, string> = {};
  for (const k of keys) data[k] = p[k] ?? '';
  data.store_passwd = createHash('md5').update(creds().store_passwd).digest('hex');
  const str = Object.keys(data).sort().map((k) => `${k}=${data[k]}`).join('&');
  return createHash('md5').update(str).digest('hex') === p.verify_sign;
}

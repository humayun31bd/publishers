import { NextResponse } from 'next/server';
import { settleFromGateway } from '@/lib/orders';
import { verifyIpnSignature } from '@/lib/sslcommerz';

/** Server-to-server IPN from SSLCommerz. Source of truth for payment. */
export async function POST(req: Request) {
  const form = Object.fromEntries((await req.formData()).entries()) as Record<string, string>;
  if (!verifyIpnSignature(form)) return NextResponse.json({ error: 'Bad signature' }, { status: 400 });
  if (form.status !== 'VALID' && form.status !== 'VALIDATED') return NextResponse.json({ ok: true, ignored: form.status });
  const r = await settleFromGateway(form.tran_id, form.val_id);
  return NextResponse.json({ ok: r.ok });
}

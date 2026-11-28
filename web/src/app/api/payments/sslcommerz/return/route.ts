import { NextResponse } from 'next/server';
import { settleFromGateway } from '@/lib/orders';
import { siteUrl } from '@/lib/http';

/** Browser redirect (POST) from gateway. Re-validates server side, then sends user to a result page. */
export async function POST(req: Request) {
  const status = new URL(req.url).searchParams.get('status');
  const form = Object.fromEntries((await req.formData()).entries()) as Record<string, string>;
  let ok = false;
  if (status === 'success' && form.val_id && form.tran_id) ok = (await settleFromGateway(form.tran_id, form.val_id)).ok;
  const dest = ok ? `/library?paid=1` : `/cart?payment=${status ?? 'fail'}`;
  return NextResponse.redirect(`${siteUrl()}${dest}`, 303);
}

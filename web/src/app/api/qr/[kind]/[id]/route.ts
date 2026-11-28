import { NextRequest } from 'next/server';
import { bookQrUrl, chapterQrUrl, qrPng, qrSvg } from '@/lib/qr';
import { supabaseAdmin } from '@/lib/supabase/server';
import { handle } from '@/lib/http';

/** GET /api/qr/book/{id}?format=svg|png  or  /api/qr/chapter/{id} */
export const GET = handle(async (req: NextRequest, { params }: { params: Promise<{ kind: string; id: string }> }) => {
  const { kind, id } = await params;
  if (kind !== 'book' && kind !== 'chapter') return new Response('Bad kind', { status: 400 });
  const table = kind === 'book' ? 'books' : 'chapters';
  const { data } = await supabaseAdmin().from(table).select('id').eq('id', id).maybeSingle();
  if (!data) return new Response('Not found', { status: 404 });
  const url = kind === 'book' ? bookQrUrl(id) : chapterQrUrl(id);
  const headers = { 'Cache-Control': 'public, max-age=86400' };
  if (req.nextUrl.searchParams.get('format') === 'png') {
    const png = await qrPng(url);
    return new Response(new Uint8Array(png), { headers: { ...headers, 'Content-Type': 'image/png', 'Content-Disposition': `inline; filename="qr-${kind}-${id}.png"` } });
  }
  return new Response(await qrSvg(url), { headers: { ...headers, 'Content-Type': 'image/svg+xml' } });
});

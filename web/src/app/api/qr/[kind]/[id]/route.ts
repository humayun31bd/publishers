import { NextRequest } from 'next/server';
import { bookQrUrl, chapterQrUrl, qrPng, qrSvg } from '@/lib/qr';
import { one } from '@/lib/db';
import { isUuid } from '@/lib/auth';
import { handle } from '@/lib/http';

/** GET /api/qr/book/{id}?format=svg|png  or  /api/qr/chapter/{id} */
export const GET = handle(async (req: NextRequest, { params }: { params: Promise<{ kind: string; id: string }> }) => {
  const { kind, id } = await params;
  if ((kind !== 'book' && kind !== 'chapter') || !isUuid(id)) return new Response('Bad request', { status: 400 });
  if (!(await one(`select 1 from ${kind === 'book' ? 'books' : 'chapters'} where id = $1`, [id]))) return new Response('Not found', { status: 404 });
  const url = kind === 'book' ? bookQrUrl(id) : chapterQrUrl(id);
  const headers = { 'Cache-Control': 'public, max-age=86400' };
  if (req.nextUrl.searchParams.get('format') === 'png') {
    const png = await qrPng(url);
    return new Response(new Uint8Array(png), { headers: { ...headers, 'Content-Type': 'image/png', 'Content-Disposition': `inline; filename="qr-${kind}-${id}.png"` } });
  }
  return new Response(await qrSvg(url), { headers: { ...headers, 'Content-Type': 'image/svg+xml' } });
});

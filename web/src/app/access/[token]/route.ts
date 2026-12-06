import { NextResponse } from 'next/server';
import { cookieOptions, SESSION_COOKIE, signSession } from '@/lib/auth';
import { one } from '@/lib/db';
import { sha256 } from '@/lib/digital';
import { siteUrl } from '@/lib/http';
import { rateLimit } from '@/lib/rate-limit';

/** Private digital-copy link sent to a buyer. Signs them in as their reader account and opens the book. */
export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'local';
  if (!rateLimit(`access:${ip}`, 30, 10 * 60_000)) return new NextResponse('Too many attempts, try later', { status: 429 });
  const link = /^[A-Za-z0-9_-]{20,80}$/.test(token)
    ? await one<{ user_id: string; book_id: string }>(
        `update digital_access_links l set uses = uses + 1, last_used_at = now()
          from users u
         where l.token_hash = $1 and l.expires_at > now() and u.id = l.user_id and u.role = 'reader' and u.active
         returning l.user_id, l.book_id`,
        [sha256(token)],
      )
    : null;
  if (!link) {
    return new NextResponse(
      '<!doctype html><meta charset="utf-8"><title>Link expired</title><body style="font-family:sans-serif;max-width:480px;margin:60px auto;text-align:center">' +
        '<h2>লিংকটি মেয়াদোত্তীর্ণ বা ভুল</h2><p>This link has expired or is invalid. Please contact ARGG Publications for a new link.</p></body>',
      { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' } },
    );
  }
  const s = signSession(link.user_id);
  const res = NextResponse.redirect(`${siteUrl()}/read/${link.book_id}`, 303);
  res.cookies.set(SESSION_COOKIE, s.token, cookieOptions());
  res.headers.set('Referrer-Policy', 'no-referrer');
  return res;
}

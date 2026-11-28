import { NextResponse, type NextRequest } from 'next/server';

/** Lightweight: blocks obvious unauthenticated access to studio pages. Real auth checks happen server-side. */
export function middleware(req: NextRequest) {
  if (req.nextUrl.pathname.startsWith('/dashboard') && !req.cookies.get('argg_session')) {
    return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(req.nextUrl.pathname)}`, req.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ['/dashboard/:path*'] };

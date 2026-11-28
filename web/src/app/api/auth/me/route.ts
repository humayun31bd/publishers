import { NextResponse } from 'next/server';
import { cookieOptions, getUser, SESSION_COOKIE } from '@/lib/auth';

export async function GET() {
  return NextResponse.json({ user: await getUser() });
}

/** Logout */
export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, '', cookieOptions(0));
  return res;
}

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { cookieOptions, SESSION_COOKIE, signSession, verifyPassword } from '@/lib/auth';
import { one } from '@/lib/db';
import { rateLimit } from '@/lib/rate-limit';
import { handle } from '@/lib/http';

const Body = z.object({ email: z.string().email(), password: z.string().min(1) });

export const POST = handle(async (req: Request) => {
  const b = Body.parse(await req.json());
  const email = b.email.toLowerCase().trim();
  if (!rateLimit(`login:${email}`, 10, 15 * 60_000)) return NextResponse.json({ error: 'Too many attempts, try later' }, { status: 429 });
  const u = await one('select id, email, role, full_name, password_hash from users where email = $1', [email]);
  if (!u || !(await verifyPassword(b.password, u.password_hash))) return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
  const { password_hash: _p, ...user } = u;
  const s = signSession(u.id);
  const res = NextResponse.json({ user, token: s.token });
  res.cookies.set(SESSION_COOKIE, s.token, cookieOptions());
  return res;
});

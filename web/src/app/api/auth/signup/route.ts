import { NextResponse } from 'next/server';
import { z } from 'zod';
import { cookieOptions, hashPassword, SESSION_COOKIE, signSession } from '@/lib/auth';
import { one } from '@/lib/db';
import { rateLimit } from '@/lib/rate-limit';
import { handle } from '@/lib/http';

const Body = z.object({ email: z.string().email().max(200), password: z.string().min(6).max(200), full_name: z.string().max(160).optional() });

export const POST = handle(async (req: Request) => {
  const ip = req.headers.get('x-forwarded-for') ?? 'local';
  if (!rateLimit(`signup:${ip}`, 10, 3600_000)) return NextResponse.json({ error: 'Too many attempts' }, { status: 429 });
  const b = Body.parse(await req.json());
  const email = b.email.toLowerCase().trim();
  if (await one('select 1 from users where email = $1', [email])) return NextResponse.json({ error: 'Email already registered' }, { status: 409 });
  const u = await one('insert into users (email, password_hash, full_name) values ($1, $2, $3) returning id, email, role, full_name', [email, await hashPassword(b.password), b.full_name ?? null]);
  const s = signSession(u.id);
  const res = NextResponse.json({ user: u, token: s.token }, { status: 201 });
  res.cookies.set(SESSION_COOKIE, s.token, cookieOptions());
  return res;
});

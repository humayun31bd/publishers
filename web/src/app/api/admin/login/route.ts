import { NextResponse } from 'next/server';
import { z } from 'zod';
import { cookieOptions, SESSION_COOKIE, signSession, verifyPassword } from '@/lib/auth';
import { one } from '@/lib/db';
import { rateLimit } from '@/lib/rate-limit';
import { handle } from '@/lib/http';
import { audit, isStaff, permissions } from '@/lib/rbac';

const Body = z.object({ email: z.string().email(), password: z.string().min(1) });

/** Staff-only login (admin / editor / publisher). Readers and authors are refused. */
export const POST = handle(async (req: Request) => {
  const b = Body.parse(await req.json());
  const email = b.email.toLowerCase().trim();
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0] ?? 'local';
  if (!rateLimit(`admin-login:${email}:${ip}`, 5, 15 * 60_000)) return NextResponse.json({ error: 'Too many attempts, try again in 15 minutes' }, { status: 429 });
  const u = await one('select id, email, role, full_name, password_hash, active from users where email = $1', [email]);
  if (!u || !(await verifyPassword(b.password, u.password_hash))) return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
  if (!u.active) return NextResponse.json({ error: 'Account disabled' }, { status: 403 });
  if (!isStaff(u.role)) return NextResponse.json({ error: 'This account has no admin access' }, { status: 403 });
  await one('update users set last_login_at = now() where id = $1', [u.id]);
  await audit(u.id, 'login', 'users', u.id);
  const s = signSession(u.id);
  const res = NextResponse.json({ user: { id: u.id, email: u.email, role: u.role, full_name: u.full_name }, permissions: permissions(u.role) });
  res.cookies.set(SESSION_COOKIE, s.token, cookieOptions());
  return res;
});

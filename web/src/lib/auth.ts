import { createHmac, randomBytes, scrypt as _scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { cookies, headers } from 'next/headers';
import { one } from './db';

const scrypt = promisify(_scrypt) as (p: string, s: Buffer, k: number) => Promise<Buffer>;

export type SessionUser = { id: string; email: string; role: 'reader' | 'author' | 'publisher' | 'editor' | 'admin'; full_name?: string | null };
export const SESSION_COOKIE = 'argg_session';
const TTL = 60 * 60 * 24 * 30; // 30 days

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const secret = () => {
  const s = process.env.AUTH_SECRET;
  if (!s && process.env.NODE_ENV === 'production') throw new Error('AUTH_SECRET not set');
  return s || 'dev-auth-secret-change-me';
};

export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  const key = await scrypt(pw, salt, 64);
  return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function verifyPassword(pw: string, stored: string) {
  const [alg, s, k] = stored.split('$');
  if (alg !== 'scrypt' || !s || !k) return false;
  const key = await scrypt(pw, Buffer.from(s, 'base64'), 64);
  const exp = Buffer.from(k, 'base64');
  return key.length === exp.length && timingSafeEqual(key, exp);
}

/** Compact signed token: base64url(uid.exp).hmac */
export function signSession(userId: string) {
  const exp = Math.floor(Date.now() / 1000) + TTL;
  const p = Buffer.from(`${userId}.${exp}`).toString('base64url');
  return { token: `${p}.${createHmac('sha256', secret()).update(p).digest('base64url')}`, exp };
}

export function readSession(token: string | undefined | null): string | null {
  if (!token) return null;
  const [p, mac] = token.split('.');
  if (!p || !mac) return null;
  const expMac = createHmac('sha256', secret()).update(p).digest('base64url');
  const a = Buffer.from(mac), b = Buffer.from(expMac);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const [uid, exp] = Buffer.from(p, 'base64url').toString().split('.');
  return Number(exp) > Date.now() / 1000 ? uid : null;
}

export const cookieOptions = (maxAge = TTL) => ({
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production' && process.env.COOKIE_SECURE !== 'false',
  path: '/',
  maxAge,
});

/** Current user from cookie (web) or Bearer token (mobile). */
export async function getUser(): Promise<SessionUser | null> {
  try {
    const h = await headers();
    const bearer = h.get('authorization')?.replace(/^Bearer\s+/i, '');
    const cookieStore = await cookies();
    const token = bearer || cookieStore.get(SESSION_COOKIE)?.value;
    const uid = readSession(token);
    if (!uid) return null;
    return await one<SessionUser>('select id, email, role, full_name from users where id = $1 and active', [uid]);
  } catch {
    return null;
  }
}

export async function requireUser(): Promise<SessionUser> {
  const u = await getUser();
  if (!u) throw new HttpError(401, 'Login required');
  return u;
}

export async function requireAdmin(): Promise<SessionUser> {
  const u = await requireUser();
  if (u.role !== 'admin') throw new HttpError(403, 'Admin only');
  return u;
}

export async function requireAuthor() {
  const user = await requireUser();
  const author = await one('select * from authors where user_id = $1', [user.id]);
  if (!author && user.role !== 'admin') throw new HttpError(403, 'Author profile required');
  return { user, author };
}

/** Entitlement: purchased, owning author, admin, or free book. */
export async function canRead(userId: string | null, bookId: string): Promise<{ ok: boolean; reason: string }> {
  const book = await one<{ price_minor: number; status: string; owner: string | null }>(
    'select b.price_minor, b.status, a.user_id as owner from books b join authors a on a.id = b.author_id where b.id = $1',
    [bookId],
  );
  if (!book) return { ok: false, reason: 'not_found' };
  if (userId && book.owner === userId) return { ok: true, reason: 'author' };
  if (userId) {
    const u = await one<{ role: string }>('select role from users where id = $1', [userId]);
    if (u?.role === 'admin') return { ok: true, reason: 'admin' };
  }
  if (book.status !== 'published') return { ok: false, reason: 'not_published' };
  if (book.price_minor === 0) return { ok: true, reason: 'free' };
  if (!userId) return { ok: false, reason: 'login' };
  const p = await one('select 1 from purchases where user_id = $1 and book_id = $2', [userId, bookId]);
  return p ? { ok: true, reason: 'purchased' } : { ok: false, reason: 'purchase_required' };
}

export const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

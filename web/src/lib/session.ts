import { cookies, headers } from 'next/headers';
import { SESSION_COOKIE, readSession, type SessionUser } from './auth';
import { one } from './db';

/** Current user from cookie (web) or Bearer token (mobile). Server component / route handler only. */
export async function getSessionUser(): Promise<SessionUser | null> {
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

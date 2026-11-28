import { supabaseAdmin, supabaseServer } from './supabase/server';

export type SessionUser = { id: string; email: string; role: 'reader' | 'author' | 'admin' };

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function getUser(): Promise<SessionUser | null> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return null;
  try {
    const sb = await supabaseServer();
    const { data } = await sb.auth.getUser();
    if (!data.user) return null;
    const { data: profile } = await supabaseAdmin().from('profiles').select('role').eq('id', data.user.id).maybeSingle();
    return { id: data.user.id, email: data.user.email ?? '', role: (profile?.role as SessionUser['role']) ?? 'reader' };
  } catch {
    return null;
  }
}

export async function requireUser(): Promise<SessionUser> {
  const u = await getUser();
  if (!u) throw new HttpError(401, 'Login required');
  return u;
}

/** Returns the author row owned by the current user (creates none). */
export async function requireAuthor() {
  const user = await requireUser();
  const { data } = await supabaseAdmin().from('authors').select('*').eq('user_id', user.id).maybeSingle();
  if (!data && user.role !== 'admin') throw new HttpError(403, 'Author profile required');
  return { user, author: data };
}

/** Entitlement: purchased, owning author, admin, or free book. */
export async function canRead(userId: string | null, bookId: string): Promise<{ ok: boolean; reason: string }> {
  const db = supabaseAdmin();
  const { data: book } = await db.from('books').select('id, price_minor, status, author_id, authors(user_id)').eq('id', bookId).maybeSingle();
  if (!book) return { ok: false, reason: 'not_found' };
  const ownerId = (book as any).authors?.user_id;
  if (userId && ownerId === userId) return { ok: true, reason: 'author' };
  if (book.status !== 'published') return { ok: false, reason: 'not_published' };
  if (!userId) return { ok: false, reason: 'login' };
  const { data: prof } = await db.from('profiles').select('role').eq('id', userId).maybeSingle();
  if (prof?.role === 'admin') return { ok: true, reason: 'admin' };
  if (book.price_minor === 0) return { ok: true, reason: 'free' };
  const { data: p } = await db.from('purchases').select('book_id').eq('user_id', userId).eq('book_id', bookId).maybeSingle();
  return p ? { ok: true, reason: 'purchased' } : { ok: false, reason: 'purchase_required' };
}

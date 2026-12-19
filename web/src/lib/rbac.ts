import { HttpError, requireUser, type SessionUser } from './auth';
import { one, q } from './db';

export type Role = 'reader' | 'author' | 'publisher' | 'editor' | 'admin';
export type Resource = 'dashboard' | 'books' | 'authors' | 'publishers' | 'users' | 'orders' | 'audit' | 'settings' | 'site';
export type Action = 'read' | 'create' | 'update' | 'delete' | 'publish';

/**
 * Permission matrix. `own` = only rows belonging to the user's publisher.
 * admin: everything. editor: content (books/authors/publishers), no users.
 * publisher: their own publisher's books + read authors.
 */
const MATRIX: Record<Role, Partial<Record<Resource, Partial<Record<Action, true | 'own'>>>>> = {
  admin: {
    dashboard: { read: true },
    books: { read: true, create: true, update: true, delete: true, publish: true },
    authors: { read: true, create: true, update: true, delete: true },
    publishers: { read: true, create: true, update: true, delete: true },
    users: { read: true, create: true, update: true, delete: true },
    orders: { read: true, create: true, update: true }, // create = import from Google Sheets/CSV
    audit: { read: true },
    settings: { read: true, update: true },
    site: { read: true, update: true },
  },
  editor: {
    dashboard: { read: true },
    books: { read: true, create: true, update: true, delete: true, publish: true },
    authors: { read: true, create: true, update: true },
    publishers: { read: true, create: true, update: true },
    orders: { read: true, update: true },
    site: { read: true, update: true }, // website texts, colours, contacts (not feature switches)
  },
  publisher: {
    dashboard: { read: true },
    books: { read: 'own', create: 'own', update: 'own', delete: 'own', publish: 'own' },
    authors: { read: true, create: true },
    publishers: { read: 'own', update: 'own' },
  },
  author: {},
  reader: {},
};

export type StaffUser = SessionUser & { role: Role; publisher_id: string | null };

export const STAFF_ROLES: Role[] = ['admin', 'editor', 'publisher'];
export const isStaff = (role?: string | null) => STAFF_ROLES.includes(role as Role);

export function can(role: string, res: Resource, act: Action): false | true | 'own' {
  return MATRIX[role as Role]?.[res]?.[act] ?? false;
}

/** Permissions map sent to the admin UI so it can hide menu items/buttons. */
export function permissions(role: string) {
  const out: Record<string, string[]> = {};
  for (const [res, acts] of Object.entries(MATRIX[role as Role] ?? {})) out[res] = Object.keys(acts!);
  return out;
}

/** Throws 401/403 unless the current user may perform act on res. Returns user + scope. */
export async function authorize(res: Resource, act: Action): Promise<{ user: StaffUser; scope: true | 'own' }> {
  const u = await requireUser();
  const full = await one<StaffUser & { active: boolean }>('select id, email, role, full_name, publisher_id, active from users where id = $1', [u.id]);
  if (!full?.active) throw new HttpError(403, 'Account disabled');
  const scope = can(full.role, res, act);
  if (!scope) throw new HttpError(403, `Forbidden: ${full.role} cannot ${act} ${res}`);
  if (scope === 'own' && !full.publisher_id) throw new HttpError(403, 'No publisher assigned to your account');
  return { user: full, scope };
}

/** Asserts a book is within the caller's scope (publisher role → own publisher only). */
export async function assertBookScope(user: StaffUser, scope: true | 'own', bookId: string) {
  const b = await one<{ publisher_id: string | null }>('select publisher_id from books where id = $1', [bookId]);
  if (!b) throw new HttpError(404, 'Book not found');
  if (scope === 'own' && b.publisher_id !== user.publisher_id) throw new HttpError(403, 'Not your publisher\'s book');
}

export async function audit(userId: string, action: string, entity: string, entityId: string | null, data?: unknown) {
  await q('insert into audit_log (user_id, action, entity, entity_id, data) values ($1,$2,$3,$4,$5)', [userId, action, entity, entityId, data ? JSON.stringify(data) : null]);
}

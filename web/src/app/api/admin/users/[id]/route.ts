import { NextResponse } from 'next/server';
import { HttpError, hashPassword } from '@/lib/auth';
import { one } from '@/lib/db';
import { handle } from '@/lib/http';
import { idFrom, updateRow, type IdCtx } from '@/lib/crud';
import { audit, authorize } from '@/lib/rbac';
import { UserInput } from '@/lib/admin-schemas';

export const PATCH = handle(async (req: Request, ctx: IdCtx) => {
  const id = await idFrom(ctx);
  const { user } = await authorize('users', 'update');
  const b = UserInput.partial().parse(await req.json());
  // Guard: an admin cannot demote or disable themselves (avoids locking everyone out).
  if (id === user.id && ((b.role && b.role !== 'admin') || b.active === false)) throw new HttpError(400, 'You cannot demote or disable your own account');
  const data: Record<string, unknown> = { ...b };
  if (b.password) data.password_hash = await hashPassword(b.password);
  const row = await updateRow('users', id, data, ['email', 'full_name', 'phone', 'role', 'publisher_id', 'active', 'password_hash'], false);
  await audit(user.id, 'update', 'users', id, { ...b, password: b.password ? '***' : undefined });
  const { password_hash: _p, ...safe } = row;
  return NextResponse.json({ user: safe });
});

export const DELETE = handle(async (_req: Request, ctx: IdCtx) => {
  const id = await idFrom(ctx);
  const { user } = await authorize('users', 'delete');
  if (id === user.id) throw new HttpError(400, 'You cannot delete your own account');
  const hasOrders = await one('select 1 from orders where user_id = $1 limit 1', [id]);
  if (hasOrders) {
    await one('update users set active = false where id = $1', [id]);
    await audit(user.id, 'disable', 'users', id);
    return NextResponse.json({ disabled: true, note: 'User has orders, disabled instead of deleted' });
  }
  await one('update authors set user_id = null where user_id = $1', [id]);
  await one('delete from users where id = $1', [id]);
  await audit(user.id, 'delete', 'users', id);
  return NextResponse.json({ deleted: true });
});

import { NextResponse } from 'next/server';
import { HttpError } from '@/lib/auth';
import { one, q } from '@/lib/db';
import { handle } from '@/lib/http';
import { idFrom, updateRow, type IdCtx } from '@/lib/crud';
import { audit, authorize } from '@/lib/rbac';
import { PublisherInput } from '@/lib/admin-schemas';

export const GET = handle(async (_req: Request, ctx: IdCtx) => {
  const id = await idFrom(ctx);
  const { user, scope } = await authorize('publishers', 'read');
  if (scope === 'own' && user.publisher_id !== id) throw new HttpError(403, 'Not your publisher');
  const publisher = await one('select * from publishers where id = $1', [id]);
  if (!publisher) throw new HttpError(404, 'Not found');
  const books = await q('select id, title, status, price_minor from books where publisher_id = $1 order by created_at desc', [id]);
  const members = await q('select id, email, full_name, role from users where publisher_id = $1 order by email', [id]);
  return NextResponse.json({ publisher, books, members });
});

export const PATCH = handle(async (req: Request, ctx: IdCtx) => {
  const id = await idFrom(ctx);
  const { user, scope } = await authorize('publishers', 'update');
  if (scope === 'own' && user.publisher_id !== id) throw new HttpError(403, 'Not your publisher');
  const b = PublisherInput.partial().parse(await req.json());
  if (scope === 'own') delete b.verified; // publishers cannot self-verify
  const publisher = await updateRow('publishers', id, b, ['name', 'description', 'logo_url', 'email', 'phone', 'website', 'address', 'verified']);
  await audit(user.id, 'update', 'publishers', id, b);
  return NextResponse.json({ publisher });
});

export const DELETE = handle(async (_req: Request, ctx: IdCtx) => {
  const id = await idFrom(ctx);
  const { user } = await authorize('publishers', 'delete');
  const n = await one<{ n: number }>('select count(*)::int n from books where publisher_id = $1', [id]);
  if (n!.n) throw new HttpError(409, `Publisher has ${n!.n} book(s). Move them first.`);
  await one('delete from publishers where id = $1', [id]);
  await audit(user.id, 'delete', 'publishers', id);
  return NextResponse.json({ deleted: true });
});

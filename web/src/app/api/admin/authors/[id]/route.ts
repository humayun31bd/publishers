import { NextResponse } from 'next/server';
import { HttpError } from '@/lib/auth';
import { one, q } from '@/lib/db';
import { handle } from '@/lib/http';
import { idFrom, updateRow, type IdCtx } from '@/lib/crud';
import { audit, authorize } from '@/lib/rbac';
import { AuthorInput } from '@/lib/admin-schemas';

export const GET = handle(async (_req: Request, ctx: IdCtx) => {
  const id = await idFrom(ctx);
  await authorize('authors', 'read');
  const author = await one('select * from authors where id = $1', [id]);
  if (!author) throw new HttpError(404, 'Not found');
  const books = await q('select id, title, status, price_minor from books where author_id = $1 order by created_at desc', [id]);
  return NextResponse.json({ author, books });
});

export const PATCH = handle(async (req: Request, ctx: IdCtx) => {
  const id = await idFrom(ctx);
  const { user } = await authorize('authors', 'update');
  const b = AuthorInput.partial().parse(await req.json());
  const author = await updateRow('authors', id, b, ['pen_name', 'full_name', 'bio', 'biography_long', 'photo_url', 'email', 'phone', 'website', 'nationality', 'location', 'verified']);
  await audit(user.id, 'update', 'authors', id, b);
  return NextResponse.json({ author });
});

export const DELETE = handle(async (_req: Request, ctx: IdCtx) => {
  const id = await idFrom(ctx);
  const { user } = await authorize('authors', 'delete');
  const n = await one<{ n: number }>('select count(*)::int n from books where author_id = $1', [id]);
  if (n!.n) throw new HttpError(409, `Author has ${n!.n} book(s). Reassign or delete them first.`);
  await one('delete from authors where id = $1', [id]);
  await audit(user.id, 'delete', 'authors', id);
  return NextResponse.json({ deleted: true });
});

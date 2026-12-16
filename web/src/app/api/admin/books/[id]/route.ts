import { NextResponse } from 'next/server';
import { HttpError, isUuid } from '@/lib/auth';
import { one, q } from '@/lib/db';
import { handle } from '@/lib/http';
import { assertBookScope, audit, authorize } from '@/lib/rbac';
import { BookAdminInput } from '@/lib/admin-schemas';

type Ctx = { params: Promise<{ id: string }> };
const getId = async (ctx: Ctx) => { const { id } = await ctx.params; if (!isUuid(id)) throw new HttpError(400, 'Bad id'); return id; };

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const id = await getId(ctx);
  const { user, scope } = await authorize('books', 'read');
  await assertBookScope(user, scope, id);
  const book = await one(
    `select b.*, a.pen_name as author, p.name as publisher from books b join authors a on a.id = b.author_id left join publishers p on p.id = b.publisher_id where b.id = $1`,
    [id],
  );
  const chapters = await q(
    `select id, position, title, jsonb_array_length(pages) as page_count, signature is not null as signed,
            left(coalesce(pages->>0,''), 200) as excerpt from chapters where book_id = $1 order by position`,
    [id],
  );
  return NextResponse.json({ book, chapters });
});

export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  const id = await getId(ctx);
  const { user, scope } = await authorize('books', 'update');
  await assertBookScope(user, scope, id);
  const b = BookAdminInput.partial().parse(await req.json());
  const sets: string[] = [];
  const args: unknown[] = [id];
  const set = (col: string, v: unknown) => { args.push(v); sets.push(`${col} = $${args.length}`); };
  for (const k of ['title', 'subtitle', 'description', 'language', 'isbn', 'cover_url', 'preview_pages', 'author_id', 'category_id'] as const) if (b[k] !== undefined) set(k, b[k] === '' ? null : b[k]);
  if (b.price_bdt !== undefined) set('price_minor', Math.round(b.price_bdt * 100));
  if (b.print_price_bdt !== undefined) set('print_price_minor', b.print_price_bdt === null ? null : Math.round(b.print_price_bdt * 100));
  if (b.publisher_id !== undefined && scope !== 'own') set('publisher_id', b.publisher_id);
  if (!sets.length) throw new HttpError(400, 'Nothing to update');
  const book = await one(`update books set ${sets.join(', ')}, updated_at = now() where id = $1 returning *`, args);
  await audit(user.id, 'update', 'books', id, b);
  return NextResponse.json({ book });
});

/** Delete: hard delete only if never sold and never published, otherwise archive (keeps buyers' access and printed QR codes). */
export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  const id = await getId(ctx);
  const { user, scope } = await authorize('books', 'delete');
  await assertBookScope(user, scope, id);
  const sold = await one('select 1 from order_items where book_id = $1 limit 1', [id]);
  const everPublished = await one('select 1 from books where id = $1 and published_at is not null', [id]);
  if (sold || everPublished) {
    await one(`update books set status = 'archived', updated_at = now() where id = $1`, [id]);
    await audit(user.id, 'archive', 'books', id);
    return NextResponse.json({ archived: true, note: sold ? 'Book has sales, archived instead of deleted' : 'Book was published (QR codes are permanent), archived instead of deleted' });
  }
  await one('delete from books where id = $1', [id]);
  await audit(user.id, 'delete', 'books', id);
  return NextResponse.json({ deleted: true });
});

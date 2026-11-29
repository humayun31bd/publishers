import { NextResponse } from 'next/server';
import { requireAdmin, HttpError, isUuid } from '@/lib/auth';
import { one } from '@/lib/db';
import { handle } from '@/lib/http';
import { publishBook } from '@/lib/publishing';

/** Admin: change status (publish / unpublish / archive) and price. */
export const PATCH = handle(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  await requireAdmin();
  const { id } = await params;
  if (!isUuid(id)) throw new HttpError(400, 'Bad id');
  const b = (await req.json()) as { status?: string; price_bdt?: number };
  if (b.price_bdt !== undefined) {
    if (!(b.price_bdt >= 0)) throw new HttpError(400, 'bad price');
    await one('update books set price_minor = $2, updated_at = now() where id = $1', [id, Math.round(b.price_bdt * 100)]);
  }
  if (b.status === 'published') await publishBook(id);
  else if (b.status && ['draft', 'review', 'archived'].includes(b.status)) await one('update books set status = $2, updated_at = now() where id = $1', [id, b.status]);
  else if (b.status) throw new HttpError(400, 'bad status');
  return NextResponse.json({ book: await one('select id, title, status, price_minor from books where id = $1', [id]) });
});

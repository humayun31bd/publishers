import { NextResponse } from 'next/server';
import { z } from 'zod';
import { HttpError, isUuid } from '@/lib/auth';
import { one } from '@/lib/db';
import { handle } from '@/lib/http';
import { assertBookScope, audit, authorize } from '@/lib/rbac';
import { importChapters, importFile, publishBook } from '@/lib/publishing';
import { bookQrUrl, chapterQrUrl } from '@/lib/qr';

type Ctx = { params: Promise<{ id: string }> };

const Action = z.discriminatedUnion('action', [
  z.object({ action: z.literal('publish') }),
  z.object({ action: z.literal('unpublish') }),
  z.object({ action: z.literal('review') }),
  z.object({ action: z.literal('chapters'), chapters: z.array(z.object({ title: z.string().min(1).max(200), body: z.string().min(1) })).min(1) }),
]);

/**
 * Book publish workflow.
 *  multipart  file=<pdf|docx|txt|md>            → import manuscript (replaces chapters, back to draft)
 *  json {action:'chapters', chapters:[...]}       → set chapters manually
 *  json {action:'review'|'publish'|'unpublish'}   → change state; publish signs every chapter + book
 */
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  if (!isUuid(id)) throw new HttpError(400, 'Bad id');
  const ct = req.headers.get('content-type') || '';
  if (ct.includes('multipart/form-data')) {
    const { user, scope } = await authorize('books', 'update');
    await assertBookScope(user, scope, id);
    const file = (await req.formData()).get('file');
    if (!(file instanceof File)) throw new HttpError(400, 'file required');
    const r = await importFile(id, file.name, Buffer.from(await file.arrayBuffer()));
    await audit(user.id, 'import', 'books', id, { file: file.name, pages: r.page_count });
    return NextResponse.json(r);
  }
  const a = Action.parse(await req.json());
  if (a.action === 'chapters') {
    const { user, scope } = await authorize('books', 'update');
    await assertBookScope(user, scope, id);
    const r = await importChapters(id, a.chapters);
    await audit(user.id, 'chapters', 'books', id, { count: a.chapters.length });
    return NextResponse.json(r);
  }
  const { user, scope } = await authorize('books', a.action === 'review' ? 'update' : 'publish');
  await assertBookScope(user, scope, id);
  if (a.action === 'publish') {
    const { chapters, bookHash } = await publishBook(id);
    await audit(user.id, 'publish', 'books', id, { hash: bookHash });
    return NextResponse.json({ status: 'published', content_hash: bookHash, qr: { book: bookQrUrl(id), chapters: chapters.map((c) => ({ id: c.id, title: c.title, url: chapterQrUrl(c.id) })) } });
  }
  const status = a.action === 'review' ? 'review' : 'draft';
  await one('update books set status = $2, updated_at = now() where id = $1', [id, status]);
  await audit(user.id, a.action, 'books', id);
  return NextResponse.json({ status });
});

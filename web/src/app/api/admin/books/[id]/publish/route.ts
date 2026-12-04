import { NextResponse } from 'next/server';
import { z } from 'zod';
import { HttpError, isUuid } from '@/lib/auth';
import { one } from '@/lib/db';
import { handle } from '@/lib/http';
import { assertBookScope, audit, authorize } from '@/lib/rbac';
import { importChapters, importFile, publishBook } from '@/lib/publishing';
import { isPageKey, savePageImage } from '@/lib/storage';
import { bookQrUrl, chapterQrUrl } from '@/lib/qr';

type Ctx = { params: Promise<{ id: string }> };

const Action = z.discriminatedUnion('action', [
  z.object({ action: z.literal('publish') }),
  z.object({ action: z.literal('unpublish') }),
  z.object({ action: z.literal('review') }),
  z.object({
    action: z.literal('chapters'),
    chapters: z.array(z.object({
      title: z.string().min(1).max(200),
      body: z.string().optional(),
      images: z.array(z.string().refine(isPageKey, 'bad image key')).max(400).optional(),
    }).refine((c) => !!c.body?.trim() || !!c.images?.length, 'chapter needs body or images')).min(1),
  }),
]);

/**
 * Book publish workflow.
 *  multipart  file=<pdf|docx|txt|md>            → import manuscript (replaces chapters, back to draft)
 *  multipart  page_image=<png|jpg|webp>         → store a page image, returns { key } for image chapters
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
    const fd = await req.formData();
    const img = fd.get('page_image');
    if (img instanceof File) {
      const ext = (img.name.split('.').pop() || '').toLowerCase();
      if (!['png', 'jpg', 'jpeg', 'webp'].includes(ext)) throw new HttpError(415, 'png/jpg/webp only');
      if (img.size > 8 * 1024 * 1024) throw new HttpError(413, 'Max 8MB per page image');
      return NextResponse.json({ key: await savePageImage(id, ext, Buffer.from(await img.arrayBuffer())) });
    }
    const file = fd.get('file');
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

import { NextResponse } from 'next/server';
import { ownBook } from '@/lib/ownership';
import { q, tx } from '@/lib/db';
import { handle } from '@/lib/http';
import { HttpError } from '@/lib/auth';
import { hashBook, hashChapter, signHash } from '@/lib/signature';
import { bookQrUrl, chapterQrUrl } from '@/lib/qr';

/** Digitally signs every chapter + the whole book, then publishes. */
export const POST = handle(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  await ownBook(id);
  const chapters = await q<{ id: string; title: string; pages: string[] }>('select id, title, pages from chapters where book_id = $1 order by position', [id]);
  if (!chapters.length) throw new HttpError(400, 'Upload a manuscript first');
  const hashes = chapters.map((c) => hashChapter(c.title, c.pages));
  const bookHash = hashBook(id, hashes);
  await tx(async (c) => {
    for (let i = 0; i < chapters.length; i++) await c.query('update chapters set content_hash = $2, signature = $3 where id = $1', [chapters[i].id, hashes[i], signHash(hashes[i])]);
    await c.query(`update books set content_hash = $2, signature = $3, signed_at = now(), status = 'published', published_at = coalesce(published_at, now()), updated_at = now() where id = $1`, [id, bookHash, signHash(bookHash)]);
  });
  return NextResponse.json({
    published: true,
    content_hash: bookHash,
    qr: { book: bookQrUrl(id), chapters: chapters.map((c) => ({ id: c.id, title: c.title, url: chapterQrUrl(c.id) })) },
  });
});

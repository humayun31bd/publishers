import { NextResponse } from 'next/server';
import { ownBook } from '@/lib/ownership';
import { handle } from '@/lib/http';
import { publishBook } from '@/lib/publishing';
import { bookQrUrl, chapterQrUrl } from '@/lib/qr';

/** Digitally signs every chapter + the whole book, then publishes. */
export const POST = handle(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  await ownBook(id);
  const { chapters, bookHash } = await publishBook(id);
  return NextResponse.json({
    published: true,
    content_hash: bookHash,
    qr: { book: bookQrUrl(id), chapters: chapters.map((c) => ({ id: c.id, title: c.title, url: chapterQrUrl(c.id) })) },
  });
});

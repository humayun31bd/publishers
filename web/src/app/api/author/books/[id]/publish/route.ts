import { NextResponse } from 'next/server';
import { ownBook } from '@/lib/ownership';
import { supabaseAdmin } from '@/lib/supabase/server';
import { handle } from '@/lib/http';
import { HttpError } from '@/lib/auth';
import { hashBook, hashChapter, signHash } from '@/lib/signature';
import { bookQrUrl, chapterQrUrl } from '@/lib/qr';

/** Digitally signs every chapter + the whole book, then publishes. */
export const POST = handle(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const { book } = await ownBook(id);
  const db = supabaseAdmin();
  const { data: chapters } = await db.from('chapters').select('id, title, pages, position').eq('book_id', id).order('position');
  if (!chapters?.length) throw new HttpError(400, 'Upload a manuscript first');
  const hashes: string[] = [];
  for (const c of chapters) {
    const h = hashChapter(c.title, c.pages as string[]);
    hashes.push(h);
    await db.from('chapters').update({ content_hash: h, signature: signHash(h) }).eq('id', c.id);
  }
  const bookHash = hashBook(id, hashes);
  const now = new Date().toISOString();
  await db.from('books').update({
    content_hash: bookHash, signature: signHash(bookHash), signed_at: now,
    status: 'published', published_at: book.published_at ?? now,
  }).eq('id', id);
  return NextResponse.json({
    published: true,
    content_hash: bookHash,
    qr: { book: bookQrUrl(id), chapters: chapters.map((c) => ({ id: c.id, title: c.title, url: chapterQrUrl(c.id) })) },
  });
});

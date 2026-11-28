import { NextResponse } from 'next/server';
import { one, q } from '@/lib/db';
import { isUuid } from '@/lib/auth';
import { hashBook, hashChapter, publicKeyPem, verifyHash } from '@/lib/signature';
import { handle } from '@/lib/http';

/** Public integrity check: recomputes hashes from stored content and verifies Ed25519 signatures. */
export const GET = handle(async (_r: Request, { params }: { params: Promise<{ bookId: string }> }) => {
  const { bookId } = await params;
  if (!isUuid(bookId)) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const book = await one('select id, title, content_hash, signature, signed_at, status from books where id = $1', [bookId]);
  if (!book || book.status !== 'published') return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const chapters = await q('select id, title, pages, content_hash, signature from chapters where book_id = $1 order by position', [bookId]);
  const results = chapters.map((c) => {
    const h = hashChapter(c.title, c.pages);
    return { id: c.id, title: c.title, hash: h, intact: h === c.content_hash, signature_valid: !!c.signature && verifyHash(h, c.signature) };
  });
  const bookHash = hashBook(bookId, results.map((c) => c.hash));
  const valid = bookHash === book.content_hash && !!book.signature && verifyHash(bookHash, book.signature) && results.every((c) => c.intact && c.signature_valid);
  return NextResponse.json({
    book: { id: book.id, title: book.title, signed_at: book.signed_at, content_hash: bookHash },
    valid,
    algorithm: 'Ed25519 over SHA-256',
    signer: 'ARGG Publications',
    public_key: publicKeyPem(),
    chapters: results.map(({ hash: _h, ...r }) => r),
  });
});

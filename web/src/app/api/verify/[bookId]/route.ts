import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/server';
import { hashBook, hashChapter, publicKeyPem, verifyHash } from '@/lib/signature';
import { handle } from '@/lib/http';

/** Public integrity check: recomputes hashes from stored content and verifies Ed25519 signatures. */
export const GET = handle(async (_r: Request, { params }: { params: Promise<{ bookId: string }> }) => {
  const { bookId } = await params;
  const db = supabaseAdmin();
  const { data: book } = await db.from('books').select('id, title, content_hash, signature, signed_at, status').eq('id', bookId).maybeSingle();
  if (!book || book.status !== 'published') return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const { data: chapters } = await db.from('chapters').select('id, title, pages, content_hash, signature, position').eq('book_id', bookId).order('position');
  const chapterResults = (chapters ?? []).map((c) => {
    const h = hashChapter(c.title, c.pages as string[]);
    return { id: c.id, title: c.title, hash: h, intact: h === c.content_hash, signature_valid: !!c.signature && verifyHash(h, c.signature) };
  });
  const bookHash = hashBook(bookId, chapterResults.map((c) => c.hash));
  const valid = bookHash === book.content_hash && !!book.signature && verifyHash(bookHash, book.signature) && chapterResults.every((c) => c.intact && c.signature_valid);
  return NextResponse.json({
    book: { id: book.id, title: book.title, signed_at: book.signed_at, content_hash: bookHash },
    valid,
    algorithm: 'Ed25519 over SHA-256',
    signer: 'ARGG Publications',
    public_key: publicKeyPem(),
    chapters: chapterResults.map(({ hash: _h, ...r }) => r),
  });
});

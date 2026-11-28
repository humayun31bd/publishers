import { HttpError, requireAuthor } from './auth';
import { supabaseAdmin } from './supabase/server';

/** Loads a book and asserts the current user owns it (or is admin). */
export async function ownBook(bookId: string) {
  const { user, author } = await requireAuthor();
  const { data: book } = await supabaseAdmin().from('books').select('*').eq('id', bookId).maybeSingle();
  if (!book) throw new HttpError(404, 'Book not found');
  if (user.role !== 'admin' && book.author_id !== author?.id) throw new HttpError(403, 'Not your book');
  return { user, author, book };
}

import { HttpError, requireAuthor } from './auth';
import { one } from './db';

/** Loads a book and asserts the current user owns it (or is admin). */
export async function ownBook(bookId: string) {
  const { user, author } = await requireAuthor();
  const book = await one('select * from books where id = $1', [bookId]);
  if (!book) throw new HttpError(404, 'Book not found');
  if (user.role !== 'admin' && book.author_id !== author?.id) throw new HttpError(403, 'Not your book');
  return { user, author, book };
}

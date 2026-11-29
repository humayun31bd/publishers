import Link from 'next/link';
import { listAuthors, listBooks } from '@/lib/books';
import BookCard from '@/components/BookCard';
import HomeClient from './_client';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const [books, authors] = await Promise.all([listBooks({ limit: 12 }), listAuthors(8)]);
  const featured = books[0] ?? null;
  const rest = books.slice(1, 7);

  return (
    <HomeClient
      books={books}
      authors={authors}
      featured={featured}
      rest={rest}
    />
  );
}

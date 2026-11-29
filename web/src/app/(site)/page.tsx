import { listAuthors, listBooks } from '@/lib/books';
import HomeClient from './_client';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const [books, authors] = await Promise.all([listBooks({ limit: 12 }), listAuthors(8)]);
  const featured = books[0] ?? null;

  return (
    <HomeClient
      authors={authors}
      featured={featured}
    />
  );
}

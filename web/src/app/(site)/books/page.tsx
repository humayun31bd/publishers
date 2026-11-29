import { listBooks } from '@/lib/books';
import BookCard from '@/components/BookCard';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Books' };

export default async function Books({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const books = await listBooks({ q });
  return (
    <div>
      <form className="mb-6"><input name="q" defaultValue={q} placeholder="Search books…" className="input" /></form>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">
        {books.map((b: any) => <BookCard key={b.id} b={b} />)}
        {!books.length && <p className="col-span-full text-stone-500">No books found.</p>}
      </div>
    </div>
  );
}

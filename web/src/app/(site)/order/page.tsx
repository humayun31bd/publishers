import { cookies } from 'next/headers';
import { listBooks } from '@/lib/books';
import { LANG_COOKIE, normalizeLang } from '@/lib/i18n';
import { PreorderForm } from '@/components/PreorderForm';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Order a book' };

/** Guest checkout: no login. Payment is confirmed by staff in /admin/orders. */
export default async function OrderPage({ searchParams }: { searchParams: Promise<{ book?: string }> }) {
  const lang = normalizeLang((await cookies()).get(LANG_COOKIE)?.value);
  const { book } = await searchParams;
  const books = await listBooks({ limit: 100 });
  return (
    <div className="mx-auto max-w-5xl py-6">
      <PreorderForm mode="buy" lang={lang} defaultBookId={book} books={books.map((b: any) => ({ id: b.id, title: b.title, price_minor: b.price_minor, print_price_minor: b.print_price_minor }))} />
    </div>
  );
}

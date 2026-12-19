import { cookies } from 'next/headers';
import { listAuthors, listBooks } from '@/lib/books';
import { getBookPublic } from '@/lib/books';
import { getFlag } from '@/lib/settings';
import { LANG_COOKIE, normalizeLang } from '@/lib/i18n';
import HomeClient from './_client';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const lang = normalizeLang((await cookies()).get(LANG_COOKIE)?.value);
  const [books, authors] = await Promise.all([listBooks({ limit: 12 }), listAuthors(8)]);
  // Featured: the Vision 2035 book if published, else the newest book. Include its chapter list.
  const featuredRow = books.find((b: any) => b.slug === 'vision-2035') ?? books[0] ?? null;
  const featured = featuredRow ? await getBookPublic(featuredRow.id) : null;
  const preorderEnabled = await getFlag('preorder_enabled');
  return (
    <HomeClient
      lang={lang}
      authors={authors}
      books={books}
      preorderEnabled={preorderEnabled}
      featured={featured ? { ...featured.book, toc: featured.toc.map((c) => ({ id: c.id, position: c.position, title: c.title })) } : null}
    />
  );
}

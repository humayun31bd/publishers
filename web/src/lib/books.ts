import { supabaseAdmin } from './supabase/server';

/** Public book detail with TOC (no page content). Accepts id or slug. */
export async function getBookPublic(idOrSlug: string) {
  const db = supabaseAdmin();
  const isUuid = /^[0-9a-f-]{36}$/i.test(idOrSlug);
  const { data: book } = await db
    .from('books')
    .select('id, slug, title, subtitle, description, language, isbn, cover_url, price_minor, currency, preview_pages, page_count, status, content_hash, signature, signed_at, published_at, authors(id, slug, pen_name, photo_url, bio, verified, user_id), categories(slug, name)')
    .eq(isUuid ? 'id' : 'slug', idOrSlug)
    .maybeSingle();
  if (!book) return null;
  const { data: chapters } = await db
    .from('chapters')
    .select('id, position, title, pages, content_hash, signature')
    .eq('book_id', book.id)
    .order('position');
  let start = 0;
  const toc = (chapters ?? []).map((c) => {
    const count = Array.isArray(c.pages) ? c.pages.length : 0;
    const row = { id: c.id, position: c.position, title: c.title, page_start: start, page_count: count, signed: !!c.signature };
    start += count;
    return row;
  });
  return { book, toc };
}

/** Loads a single global page index from the ordered chapters. Server only. */
export async function loadPage(bookId: string, n: number) {
  const { data: chapters } = await supabaseAdmin()
    .from('chapters')
    .select('id, title, position, pages')
    .eq('book_id', bookId)
    .order('position');
  let i = n;
  for (const c of chapters ?? []) {
    const pages = (c.pages as string[]) ?? [];
    if (i < pages.length) return { chapterId: c.id, chapterTitle: c.title, text: pages[i], isChapterStart: i === 0 };
    i -= pages.length;
  }
  return null;
}

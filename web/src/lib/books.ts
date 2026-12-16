import { one, q } from './db';
import { isUuid } from './http';

const AUTHOR_JSON = `json_build_object('id', a.id, 'slug', a.slug, 'pen_name', a.pen_name, 'photo_url', a.photo_url) as authors`;

/** Published catalogue listing. */
export async function listBooks(opts: { q?: string | null; limit?: number } = {}) {
  return q(
    `select b.id, b.slug, b.title, b.subtitle, b.cover_url, b.price_minor, b.print_price_minor, b.currency, b.language, b.page_count, b.published_at, ${AUTHOR_JSON}
     from books b join authors a on a.id = b.author_id
     where b.status = 'published' and ($1::text is null or b.title ilike '%' || $1 || '%')
     order by b.published_at desc nulls last limit $2`,
    [opts.q || null, opts.limit ?? 60],
  );
}

/** Public book detail + TOC (never page text). Accepts id or slug. */
export async function getBookPublic(idOrSlug: string) {
  // Route params arrive percent-encoded for non-ASCII (e.g. Bangla) slugs.
  try { idOrSlug = decodeURIComponent(idOrSlug).normalize('NFC'); } catch { /* keep raw */ }
  const book = await one(
    `select b.id, b.slug, b.title, b.subtitle, b.description, b.language, b.isbn, b.cover_url, b.price_minor, b.print_price_minor, b.currency,
            b.preview_pages, b.page_count, b.status, b.content_hash, b.signature, b.signed_at, b.published_at,
            json_build_object('id', a.id, 'slug', a.slug, 'pen_name', a.pen_name, 'photo_url', a.photo_url, 'bio', a.bio, 'verified', a.verified) as authors,
            a.user_id as owner_id
     from books b join authors a on a.id = b.author_id where ${isUuid(idOrSlug) ? 'b.id = $1::uuid' : 'b.slug = $1'}`,
    [idOrSlug],
  );
  if (!book) return null;
  const chapters = await q<{ id: string; position: number; title: string; page_count: number; signed: boolean }>(
    `select id, position, title, jsonb_array_length(pages) as page_count, signature is not null as signed
     from chapters where book_id = $1 order by position`,
    [book.id],
  );
  let start = 0;
  const toc = chapters.map((c) => {
    const row = { ...c, page_start: start };
    start += c.page_count;
    return row;
  });
  return { book, toc };
}

/** One global page index across ordered chapters. Server only. */
export async function loadPage(bookId: string, n: number) {
  return one<{ chapterId: string; chapterTitle: string; text: string; isChapterStart: boolean }>(
    `with c as (
       select id, title, pages, jsonb_array_length(pages) as cnt,
              coalesce(sum(jsonb_array_length(pages)) over (order by position rows between unbounded preceding and 1 preceding), 0) as start
       from chapters where book_id = $1)
     select id as "chapterId", title as "chapterTitle", pages ->> ($2 - start)::int as text, ($2 - start) = 0 as "isChapterStart"
     from c where $2 >= start and $2 < start + cnt`,
    [bookId, n],
  );
}

export async function listAuthors(limit = 200) {
  return q('select slug, pen_name, photo_url, bio, verified from authors order by pen_name limit $1', [limit]);
}

export async function getAuthorBySlug(slug: string) {
  const author = await one(
    `select id, slug, pen_name, full_name, photo_url, cover_url, bio, biography_long, nationality, location, website,
            socials, genres, awards, education, verified, created_at from authors where slug = $1`,
    [slug],
  );
  if (!author) return null;
  const books = await q(
    `select id, slug, title, cover_url, price_minor, published_at from books where author_id = $1 and status = 'published' order by published_at desc`,
    [author.id],
  );
  return { author, books };
}

export async function getLibrary(userId: string) {
  return q(
    `select b.id, b.slug, b.title, b.cover_url, b.page_count, json_build_object('pen_name', a.pen_name) as authors,
            p.license_code, coalesce(r.page, 0) as last_page, r.page is not null as started
     from purchases p join books b on b.id = p.book_id join authors a on a.id = b.author_id
     left join reading_progress r on r.user_id = p.user_id and r.book_id = p.book_id
     where p.user_id = $1 order by p.created_at desc`,
    [userId],
  );
}

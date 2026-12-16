import { NextResponse } from 'next/server';
import { BookAdminInput } from '@/lib/admin-schemas';
import { HttpError } from '@/lib/auth';
import { one, q } from '@/lib/db';
import { handle, slugify } from '@/lib/http';
import { audit, authorize } from '@/lib/rbac';


/** List books with search, status filter and paging. Publisher role sees only own books. */
export const GET = handle(async (req: Request) => {
  const { user, scope } = await authorize('books', 'read');
  const u = new URL(req.url);
  const where: string[] = [];
  const args: unknown[] = [];
  const add = (sql: string, v: unknown) => { args.push(v); where.push(sql.replace('?', `$${args.length}`)); };
  if (scope === 'own') add('b.publisher_id = ?', user.publisher_id);
  if (u.searchParams.get('q')) add('(b.title ilike ? or a.pen_name ilike ?)'.replace('?)', `$${args.length + 1})`), `%${u.searchParams.get('q')}%`);
  if (u.searchParams.get('status')) add('b.status = ?::book_status', u.searchParams.get('status'));
  if (u.searchParams.get('publisher_id')) add('b.publisher_id = ?', u.searchParams.get('publisher_id'));
  if (u.searchParams.get('author_id')) add('b.author_id = ?', u.searchParams.get('author_id'));
  const limit = Math.min(100, Number(u.searchParams.get('limit')) || 25);
  const offset = Math.max(0, Number(u.searchParams.get('offset')) || 0);
  const w = where.length ? 'where ' + where.join(' and ') : '';
  const books = await q(
    `select b.id, b.slug, b.title, b.status, b.price_minor, b.page_count, b.cover_url, b.updated_at, b.signature is not null as signed,
            a.id as author_id, a.pen_name as author, p.id as publisher_id, p.name as publisher
       from books b join authors a on a.id = b.author_id left join publishers p on p.id = b.publisher_id
       ${w} order by b.updated_at desc limit ${limit} offset ${offset}`,
    args,
  );
  const { total } = (await one(`select count(*)::int total from books b join authors a on a.id = b.author_id ${w}`, args))!;
  return NextResponse.json({ books, total, limit, offset });
});

/** Create book (metadata only). Content is added on the publish page. */
export const POST = handle(async (req: Request) => {
  const { user, scope } = await authorize('books', 'create');
  const b = BookAdminInput.parse(await req.json());
  const publisherId = scope === 'own' ? user.publisher_id : b.publisher_id ?? null;
  if (!(await one('select 1 from authors where id = $1', [b.author_id]))) throw new HttpError(400, 'Author not found');
  const book = await one(
    `insert into books (author_id, publisher_id, category_id, slug, title, subtitle, description, language, isbn, cover_url, price_minor, preview_pages, print_price_minor)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) returning *`,
    [b.author_id, publisherId, b.category_id ?? null, slugify(b.title), b.title, b.subtitle ?? null, b.description ?? null, b.language, b.isbn ?? null, b.cover_url || null, Math.round(b.price_bdt * 100), b.preview_pages, b.print_price_bdt == null ? null : Math.round(b.print_price_bdt * 100)],
  );
  await audit(user.id, 'create', 'books', book.id, { title: b.title });
  return NextResponse.json({ book }, { status: 201 });
});

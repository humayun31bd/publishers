import { NextResponse } from 'next/server';
import { one, q } from '@/lib/db';
import { handle } from '@/lib/http';
import { authorize } from '@/lib/rbac';

export const GET = handle(async () => {
  const { user, scope } = await authorize('dashboard', 'read');
  const own = scope === 'own' || user.role === 'publisher';
  const pf = own ? 'where publisher_id = $1' : '';
  const args = own ? [user.publisher_id] : [];
  const books = await one(
    `select count(*)::int total, count(*) filter (where status='published')::int published, count(*) filter (where status='draft')::int draft,
            count(*) filter (where status='review')::int review, count(*) filter (where price_minor=0)::int free from books ${pf}`,
    args,
  );
  const counts = own ? {} : await one(
    `select (select count(*)::int from authors) authors, (select count(*)::int from publishers) publishers,
            (select count(*)::int from users) users, (select count(*)::int from orders where status='paid') paid_orders,
            (select coalesce(sum(amount_minor),0)::bigint from orders where status='paid') revenue_minor`,
  );
  const recent = await q(`select id, title, status, updated_at from books ${pf} order by updated_at desc limit 6`, args);
  return NextResponse.json({ books, ...counts, recent });
});

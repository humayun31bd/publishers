import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { one, q } from '@/lib/db';
import { handle } from '@/lib/http';

export const GET = handle(async () => {
  const user = await requireUser();
  const items = await q(
    `select c.book_id, c.added_at, json_build_object('id', b.id, 'slug', b.slug, 'title', b.title, 'cover_url', b.cover_url, 'price_minor', b.price_minor,
            'currency', b.currency, 'authors', json_build_object('pen_name', a.pen_name)) as books
     from cart_items c join books b on b.id = c.book_id join authors a on a.id = b.author_id where c.user_id = $1 order by c.added_at`,
    [user.id],
  );
  const total = items.reduce((s, i: any) => s + (i.books?.price_minor ?? 0), 0);
  return NextResponse.json({ items, total_minor: total });
});

const Add = z.object({ book_id: z.string().uuid() });

export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const { book_id } = Add.parse(await req.json());
  if (await one('select 1 from purchases where user_id = $1 and book_id = $2', [user.id, book_id])) return NextResponse.json({ error: 'Already in your library' }, { status: 409 });
  const b = await one<{ price_minor: number }>(`select price_minor from books where id = $1 and status = 'published'`, [book_id]);
  if (!b) return NextResponse.json({ error: 'Book not available' }, { status: 404 });
  if (b.price_minor === 0) return NextResponse.json({ error: 'This book is free, just open it and read' }, { status: 409 });
  await one('insert into cart_items (user_id, book_id) values ($1, $2) on conflict do nothing', [user.id, book_id]);
  return NextResponse.json({ ok: true });
});

export const DELETE = handle(async (req: Request) => {
  const user = await requireUser();
  const book_id = new URL(req.url).searchParams.get('book_id');
  if (book_id) await one('delete from cart_items where user_id = $1 and book_id = $2', [user.id, book_id]);
  else await one('delete from cart_items where user_id = $1', [user.id]);
  return NextResponse.json({ ok: true });
});

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase/server';
import { handle } from '@/lib/http';

export const GET = handle(async () => {
  const user = await requireUser();
  const { data } = await supabaseAdmin()
    .from('cart_items')
    .select('book_id, added_at, books(id, slug, title, cover_url, price_minor, currency, authors(pen_name))')
    .eq('user_id', user.id);
  const items = data ?? [];
  const total = items.reduce((s, i: any) => s + (i.books?.price_minor ?? 0), 0);
  return NextResponse.json({ items, total_minor: total });
});

const Add = z.object({ book_id: z.string().uuid() });

export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const { book_id } = Add.parse(await req.json());
  const db = supabaseAdmin();
  const { data: owned } = await db.from('purchases').select('book_id').eq('user_id', user.id).eq('book_id', book_id).maybeSingle();
  if (owned) return NextResponse.json({ error: 'Already in your library' }, { status: 409 });
  await db.from('cart_items').upsert({ user_id: user.id, book_id });
  return NextResponse.json({ ok: true });
});

export const DELETE = handle(async (req: Request) => {
  const user = await requireUser();
  const book_id = new URL(req.url).searchParams.get('book_id');
  const q = supabaseAdmin().from('cart_items').delete().eq('user_id', user.id);
  await (book_id ? q.eq('book_id', book_id) : q);
  return NextResponse.json({ ok: true });
});

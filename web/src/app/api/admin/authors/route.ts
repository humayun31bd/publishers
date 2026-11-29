import { NextResponse } from 'next/server';
import { AuthorInput } from '@/lib/admin-schemas';
import { one, q } from '@/lib/db';
import { handle, slugify } from '@/lib/http';
import { audit, authorize } from '@/lib/rbac';


export const GET = handle(async (req: Request) => {
  await authorize('authors', 'read');
  const s = new URL(req.url).searchParams.get('q');
  const authors = await q(
    `select a.id, a.slug, a.pen_name, a.full_name, a.email, a.photo_url, a.verified, a.created_at, u.email as user_email,
            (select count(*)::int from books b where b.author_id = a.id) as books
       from authors a left join users u on u.id = a.user_id
      ${s ? 'where a.pen_name ilike $1 or a.full_name ilike $1' : ''} order by a.pen_name limit 200`,
    s ? [`%${s}%`] : [],
  );
  return NextResponse.json({ authors });
});

export const POST = handle(async (req: Request) => {
  const { user } = await authorize('authors', 'create');
  const b = AuthorInput.parse(await req.json());
  const a = await one(
    `insert into authors (slug, pen_name, full_name, bio, biography_long, photo_url, email, phone, website, nationality, location, verified)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) returning *`,
    [slugify(b.pen_name), b.pen_name, b.full_name ?? null, b.bio ?? null, b.biography_long ?? null, b.photo_url || null, b.email || null, b.phone ?? null, b.website ?? null, b.nationality ?? null, b.location ?? null, user.role === 'publisher' ? false : b.verified ?? false],
  );
  await audit(user.id, 'create', 'authors', a.id, { pen_name: b.pen_name });
  return NextResponse.json({ author: a }, { status: 201 });
});

import { NextResponse } from 'next/server';
import { PublisherInput } from '@/lib/admin-schemas';
import { one, q } from '@/lib/db';
import { handle, slugify } from '@/lib/http';
import { audit, authorize } from '@/lib/rbac';


export const GET = handle(async (req: Request) => {
  const { user, scope } = await authorize('publishers', 'read');
  const s = new URL(req.url).searchParams.get('q');
  const where: string[] = []; const args: unknown[] = [];
  if (scope === 'own') { args.push(user.publisher_id); where.push(`p.id = $${args.length}`); }
  if (s) { args.push(`%${s}%`); where.push(`p.name ilike $${args.length}`); }
  const publishers = await q(
    `select p.*, (select count(*)::int from books b where b.publisher_id = p.id) as books,
            (select count(*)::int from users u where u.publisher_id = p.id) as members
       from publishers p ${where.length ? 'where ' + where.join(' and ') : ''} order by p.name`,
    args,
  );
  return NextResponse.json({ publishers });
});

export const POST = handle(async (req: Request) => {
  const { user } = await authorize('publishers', 'create');
  const b = PublisherInput.parse(await req.json());
  const p = await one(
    `insert into publishers (slug, name, description, logo_url, email, phone, website, address, verified) values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning *`,
    [slugify(b.name), b.name, b.description ?? null, b.logo_url || null, b.email || null, b.phone ?? null, b.website ?? null, b.address ?? null, b.verified ?? false],
  );
  await audit(user.id, 'create', 'publishers', p.id, { name: b.name });
  return NextResponse.json({ publisher: p }, { status: 201 });
});

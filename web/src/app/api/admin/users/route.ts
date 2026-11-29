import { NextResponse } from 'next/server';
import { UserInput, ROLES } from '@/lib/admin-schemas';
import { hashPassword } from '@/lib/auth';
import { one, q } from '@/lib/db';
import { handle } from '@/lib/http';
import { audit, authorize } from '@/lib/rbac';


export const GET = handle(async (req: Request) => {
  await authorize('users', 'read');
  const u = new URL(req.url).searchParams;
  const where: string[] = []; const args: unknown[] = [];
  if (u.get('q')) { args.push(`%${u.get('q')}%`); where.push(`(u.email ilike $${args.length} or u.full_name ilike $${args.length})`); }
  if (u.get('role')) { args.push(u.get('role')); where.push(`u.role = $${args.length}::user_role`); }
  const users = await q(
    `select u.id, u.email, u.full_name, u.phone, u.role, u.active, u.publisher_id, p.name as publisher, u.created_at, u.last_login_at
       from users u left join publishers p on p.id = u.publisher_id ${where.length ? 'where ' + where.join(' and ') : ''}
      order by u.created_at desc limit 300`,
    args,
  );
  return NextResponse.json({ users, roles: ROLES });
});

export const POST = handle(async (req: Request) => {
  const { user } = await authorize('users', 'create');
  const b = UserInput.parse(await req.json());
  const created = await one(
    `insert into users (email, password_hash, full_name, phone, role, publisher_id, active) values ($1,$2,$3,$4,$5,$6,$7)
     returning id, email, full_name, role, active, publisher_id`,
    [b.email, await hashPassword(b.password), b.full_name ?? null, b.phone ?? null, b.role, b.publisher_id ?? null, b.active],
  );
  await audit(user.id, 'create', 'users', created.id, { email: b.email, role: b.role });
  return NextResponse.json({ user: created }, { status: 201 });
});

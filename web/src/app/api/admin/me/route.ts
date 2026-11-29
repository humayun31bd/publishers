import { NextResponse } from 'next/server';
import { getSessionUser as getUser } from '@/lib/session';
import { one } from '@/lib/db';
import { handle } from '@/lib/http';
import { isStaff, permissions } from '@/lib/rbac';

/** Current staff user + permission map (used by admin UI to build the sidebar). */
export const GET = handle(async () => {
  const u = await getUser();
  if (!u) return NextResponse.json({ error: 'Login required' }, { status: 401 });
  if (!isStaff(u.role)) return NextResponse.json({ error: 'No admin access' }, { status: 403 });
  const extra = await one('select u.publisher_id, p.name as publisher_name from users u left join publishers p on p.id = u.publisher_id where u.id = $1', [u.id]);
  return NextResponse.json({ user: { ...u, ...extra }, permissions: permissions(u.role) });
});

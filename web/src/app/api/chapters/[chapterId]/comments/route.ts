import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { one, q } from '@/lib/db';
import { rateLimit } from '@/lib/rate-limit';
import { handle } from '@/lib/http';

type P = { params: Promise<{ chapterId: string }> };

export const GET = handle(async (_r: Request, { params }: P) => {
  const { chapterId } = await params;
  const comments = await q(
    `select c.id, c.body, c.parent_id, c.created_at, json_build_object('full_name', u.full_name) as profiles
     from comments c join users u on u.id = c.user_id where c.chapter_id = $1 and not c.hidden order by c.created_at limit 500`,
    [chapterId],
  );
  return NextResponse.json({ comments });
});

const Body = z.object({ body: z.string().trim().min(1).max(2000), parent_id: z.string().uuid().optional() });

export const POST = handle(async (req: Request, { params }: P) => {
  const { chapterId } = await params;
  const user = await requireUser();
  if (!rateLimit(`c:${user.id}`, 10, 60_000)) return NextResponse.json({ error: 'Too many comments' }, { status: 429 });
  const b = Body.parse(await req.json());
  const comment = await one('insert into comments (chapter_id, user_id, body, parent_id) values ($1,$2,$3,$4) returning id, body, parent_id, created_at', [chapterId, user.id, b.body, b.parent_id ?? null]);
  return NextResponse.json({ comment }, { status: 201 });
});

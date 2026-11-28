import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase/server';
import { rateLimit } from '@/lib/rate-limit';
import { handle } from '@/lib/http';

type P = { params: Promise<{ chapterId: string }> };

export const GET = handle(async (_r: Request, { params }: P) => {
  const { chapterId } = await params;
  const { data } = await supabaseAdmin()
    .from('comments')
    .select('id, body, parent_id, created_at, profiles(full_name)')
    .eq('chapter_id', chapterId)
    .eq('hidden', false)
    .order('created_at', { ascending: true })
    .limit(500);
  return NextResponse.json({ comments: data ?? [] });
});

const Body = z.object({ body: z.string().trim().min(1).max(2000), parent_id: z.string().uuid().optional() });

export const POST = handle(async (req: Request, { params }: P) => {
  const { chapterId } = await params;
  const user = await requireUser();
  if (!rateLimit(`c:${user.id}`, 10, 60_000)) return NextResponse.json({ error: 'Too many comments' }, { status: 429 });
  const input = Body.parse(await req.json());
  const { data, error } = await supabaseAdmin()
    .from('comments')
    .insert({ chapter_id: chapterId, user_id: user.id, ...input })
    .select('id, body, parent_id, created_at')
    .single();
  if (error) throw error;
  return NextResponse.json({ comment: data }, { status: 201 });
});

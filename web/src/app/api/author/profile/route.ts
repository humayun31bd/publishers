import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase/server';
import { handle, slugify } from '@/lib/http';

const Profile = z.object({
  pen_name: z.string().min(2).max(120),
  full_name: z.string().max(160).optional(),
  photo_url: z.string().url().optional().or(z.literal('')),
  cover_url: z.string().url().optional().or(z.literal('')),
  bio: z.string().max(600).optional(),
  biography_long: z.string().max(20000).optional(),
  date_of_birth: z.string().optional().or(z.literal('')),
  nationality: z.string().max(80).optional(),
  location: z.string().max(160).optional(),
  email: z.string().email().optional().or(z.literal('')),
  phone: z.string().max(30).optional(),
  website: z.string().url().optional().or(z.literal('')),
  socials: z.record(z.string()).optional(),
  genres: z.array(z.string()).optional(),
  awards: z.array(z.object({ title: z.string(), year: z.string().optional() })).optional(),
  education: z.array(z.object({ degree: z.string(), institution: z.string().optional(), year: z.string().optional() })).optional(),
});

export const GET = handle(async () => {
  const user = await requireUser();
  const { data } = await supabaseAdmin().from('authors').select('*').eq('user_id', user.id).maybeSingle();
  return NextResponse.json({ author: data });
});

/** Create or update the current user's author profile. Promotes reader -> author. */
export const PUT = handle(async (req: Request) => {
  const user = await requireUser();
  const input = Profile.parse(await req.json());
  const clean = Object.fromEntries(Object.entries(input).map(([k, v]) => [k, v === '' ? null : v]));
  const db = supabaseAdmin();
  const { data: existing } = await db.from('authors').select('id, slug').eq('user_id', user.id).maybeSingle();
  const row = existing
    ? (await db.from('authors').update({ ...clean, updated_at: new Date().toISOString() }).eq('id', existing.id).select().single()).data
    : (await db.from('authors').insert({ ...clean, user_id: user.id, slug: slugify(input.pen_name) }).select().single()).data;
  if (user.role === 'reader') await db.from('profiles').update({ role: 'author' }).eq('id', user.id);
  return NextResponse.json({ author: row });
});

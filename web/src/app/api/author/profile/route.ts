import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { one } from '@/lib/db';
import { handle, slugify } from '@/lib/http';

const Profile = z.object({
  pen_name: z.string().min(2).max(120),
  full_name: z.string().max(160).optional(),
  photo_url: z.string().max(500).optional(),
  cover_url: z.string().max(500).optional(),
  bio: z.string().max(600).optional(),
  biography_long: z.string().max(20000).optional(),
  date_of_birth: z.string().optional(),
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

const COLS = ['pen_name', 'full_name', 'photo_url', 'cover_url', 'bio', 'biography_long', 'date_of_birth', 'nationality', 'location', 'email', 'phone', 'website', 'socials', 'genres', 'awards', 'education'] as const;
const JSONB = new Set(['socials', 'awards', 'education']);

export const GET = handle(async () => {
  const user = await requireUser();
  return NextResponse.json({ author: await one('select * from authors where user_id = $1', [user.id]) });
});

/** Create or update the current user's author profile. Promotes reader -> author. */
export const PUT = handle(async (req: Request) => {
  const user = await requireUser();
  const input = Profile.parse(await req.json());
  const vals = COLS.map((c) => {
    const v = (input as any)[c];
    if (v === '' || v === undefined) return c === 'genres' ? [] : JSONB.has(c) ? (c === 'socials' ? '{}' : '[]') : null;
    return JSONB.has(c) ? JSON.stringify(v) : v;
  });
  const existing = await one('select id from authors where user_id = $1', [user.id]);
  let row;
  if (existing) {
    const set = COLS.map((c, i) => `${c} = $${i + 2}`).join(', ');
    row = await one(`update authors set ${set}, updated_at = now() where id = $1 returning *`, [existing.id, ...vals]);
  } else {
    const ph = COLS.map((_, i) => `$${i + 3}`).join(', ');
    row = await one(`insert into authors (user_id, slug, ${COLS.join(', ')}) values ($1, $2, ${ph}) returning *`, [user.id, slugify(input.pen_name), ...vals]);
  }
  if (user.role === 'reader') await one(`update users set role = 'author' where id = $1`, [user.id]);
  return NextResponse.json({ author: row });
});

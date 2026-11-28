import { NextResponse } from 'next/server';
import { getAuthorBySlug } from '@/lib/books';
import { handle } from '@/lib/http';

export const GET = handle(async (_req: Request, { params }: { params: Promise<{ slug: string }> }) => {
  const { slug } = await params;
  const r = await getAuthorBySlug(slug);
  if (!r) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json(r);
});

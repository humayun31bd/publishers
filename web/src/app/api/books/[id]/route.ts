import { NextResponse } from 'next/server';
import { getBookPublic } from '@/lib/books';
import { getUser, canRead } from '@/lib/auth';
import { handle } from '@/lib/http';

export const GET = handle(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const res = await getBookPublic(id);
  if (!res) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const user = await getUser();
  const access = await canRead(user?.id ?? null, res.book.id);
  if (res.book.status !== 'published' && access.reason !== 'author' && access.reason !== 'admin')
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const { user_id: _omit, ...author } = (res.book as any).authors ?? {};
  return NextResponse.json({ book: { ...res.book, authors: author }, toc: res.toc, access });
});

import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { getLibrary } from '@/lib/books';
import { handle } from '@/lib/http';

export const GET = handle(async () => {
  const user = await requireUser();
  return NextResponse.json({ books: await getLibrary(user.id) });
});

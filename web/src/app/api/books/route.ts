import { NextRequest, NextResponse } from 'next/server';
import { listBooks } from '@/lib/books';
import { handle } from '@/lib/http';

export const GET = handle(async (req: NextRequest) => {
  return NextResponse.json({ books: await listBooks({ q: req.nextUrl.searchParams.get('q') }) });
});

import { NextRequest, NextResponse } from 'next/server';
import { getUser, canRead } from '@/lib/auth';
import { issueReaderToken } from '@/lib/reader-token';
import { handle } from '@/lib/http';

/** Issues a short-lived reader token. Anonymous users get preview-only access (token null). */
export const POST = handle(async (_req: NextRequest, { params }: { params: Promise<{ bookId: string }> }) => {
  const { bookId } = await params;
  const user = await getUser();
  const access = await canRead(user?.id ?? null, bookId);
  const t = user ? issueReaderToken(user.id, bookId) : null;
  return NextResponse.json({
    access,
    token: t?.token ?? null,
    exp: t?.exp ?? null,
    watermark: user ? `${user.email} • ${user.id.slice(0, 8)}` : 'PREVIEW',
  });
});

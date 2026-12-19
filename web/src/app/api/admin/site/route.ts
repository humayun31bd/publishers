import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { handle } from '@/lib/http';
import { audit, authorize } from '@/lib/rbac';
import { getSiteContent, saveSiteContent } from '@/lib/site-content';
import { DEFAULT_CONTENT } from '@/lib/site-schema';

export const GET = handle(async () => {
  const { scope } = await authorize('site', 'read');
  return NextResponse.json({ content: await getSiteContent(), defaults: DEFAULT_CONTENT, scope });
});

export const PUT = handle(async (req: Request) => {
  const { user } = await authorize('site', 'update');
  const body = await req.json();
  const content = await saveSiteContent(body?.content, user.id);
  await audit(user.id, 'update', 'site_content', null, { by: user.email });
  revalidatePath('/', 'layout');
  return NextResponse.json({ content });
});

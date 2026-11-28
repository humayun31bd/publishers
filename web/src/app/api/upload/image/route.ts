import { NextResponse } from 'next/server';
import { requireUser, HttpError } from '@/lib/auth';
import { savePublic } from '@/lib/storage';
import { handle } from '@/lib/http';

const EXT: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/webp': 'webp' };

/** Image upload for covers and author photos. */
export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const form = await req.formData();
  const file = form.get('file');
  const bucket = form.get('bucket') === 'author-photos' ? 'author-photos' : 'covers';
  if (!(file instanceof File)) throw new HttpError(400, 'file required');
  const ext = EXT[file.type];
  if (!ext) throw new HttpError(415, 'PNG, JPG or WEBP only');
  if (file.size > 5 * 1024 * 1024) throw new HttpError(413, 'Max 5MB');
  const url = await savePublic(`${bucket}-${user.id.slice(0, 8)}`, ext, Buffer.from(await file.arrayBuffer()));
  return NextResponse.json({ url });
});

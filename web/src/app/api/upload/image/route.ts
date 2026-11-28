import { NextResponse } from 'next/server';
import { requireUser, HttpError } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase/server';
import { handle } from '@/lib/http';

/** Public image upload for covers and author photos (authors only). Returns public URL. */
export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const form = await req.formData();
  const file = form.get('file');
  const bucket = form.get('bucket') === 'author-photos' ? 'author-photos' : 'covers';
  if (!(file instanceof File)) throw new HttpError(400, 'file required');
  if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) throw new HttpError(415, 'PNG, JPG or WEBP only');
  if (file.size > 5 * 1024 * 1024) throw new HttpError(413, 'Max 5MB');
  const ext = file.type.split('/')[1].replace('jpeg', 'jpg');
  const path = `${user.id}/${Date.now()}.${ext}`;
  const db = supabaseAdmin();
  const { error } = await db.storage.from(bucket).upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type });
  if (error) throw error;
  return NextResponse.json({ url: db.storage.from(bucket).getPublicUrl(path).data.publicUrl });
});

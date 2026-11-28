import { redirect, notFound } from 'next/navigation';
import { supabaseAdmin } from '@/lib/supabase/server';

/** QR entry points: /q/b/{bookId}, /q/c/{chapterId} */
export default async function QrResolve({ params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await params;
  const db = supabaseAdmin();
  if (kind === 'b') {
    const { data } = await db.from('books').select('slug').eq('id', id).maybeSingle();
    if (data) redirect(`/books/${data.slug}`);
  }
  if (kind === 'c') {
    const { data } = await db.from('chapters').select('id, books(slug)').eq('id', id).maybeSingle();
    if (data) redirect(`/books/${(data as any).books.slug}/chapters/${data.id}`);
  }
  notFound();
}

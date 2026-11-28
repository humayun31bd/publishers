import { NextResponse } from 'next/server';
import { ownBook } from '@/lib/ownership';
import { supabaseAdmin } from '@/lib/supabase/server';
import { handle } from '@/lib/http';
import { HttpError } from '@/lib/auth';
import { paginate, splitChapters } from '@/lib/paginate';

/**
 * Upload manuscript (.docx / .txt / .md) as multipart "file", or JSON {chapters:[{title, body}]}.
 * Replaces all chapters. Book returns to draft (must be re-published / re-signed).
 */
export const POST = handle(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const { book } = await ownBook(id);
  let parts: { title: string; body: string }[];
  const ct = req.headers.get('content-type') || '';
  if (ct.includes('multipart/form-data')) {
    const form = await req.formData();
    const file = form.get('file');
    if (!(file instanceof File)) throw new HttpError(400, 'file required');
    if (file.size > 20 * 1024 * 1024) throw new HttpError(413, 'Max 20MB');
    const buf = Buffer.from(await file.arrayBuffer());
    let text: string;
    if (file.name.toLowerCase().endsWith('.docx')) {
      const mammoth = await import('mammoth');
      text = (await mammoth.extractRawText({ buffer: buf })).value;
    } else if (/\.(txt|md)$/i.test(file.name)) {
      text = buf.toString('utf8');
    } else throw new HttpError(415, 'Upload .docx, .txt or .md');
    // keep private original for the author/admin only
    await supabaseAdmin().storage.from('manuscripts').upload(`${id}/${Date.now()}-${file.name}`, buf, { upsert: false });
    parts = splitChapters(text);
  } else {
    const body = (await req.json()) as { chapters?: { title: string; body: string }[] };
    if (!body.chapters?.length) throw new HttpError(400, 'chapters required');
    parts = body.chapters;
  }
  const db = supabaseAdmin();
  await db.from('chapters').delete().eq('book_id', id);
  const rows = parts.map((p, i) => ({ book_id: id, position: i + 1, title: p.title.slice(0, 200), pages: paginate(p.body) }));
  const { error } = await db.from('chapters').insert(rows);
  if (error) throw error;
  const pageCount = rows.reduce((s, r) => s + r.pages.length, 0);
  await db.from('books').update({ page_count: pageCount, status: book.status === 'published' ? 'draft' : book.status, signature: null, content_hash: null }).eq('id', id);
  return NextResponse.json({ chapters: rows.map((r) => ({ title: r.title, pages: r.pages.length })), page_count: pageCount });
});

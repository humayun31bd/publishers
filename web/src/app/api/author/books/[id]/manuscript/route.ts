import { NextResponse } from 'next/server';
import { ownBook } from '@/lib/ownership';
import { tx } from '@/lib/db';
import { handle } from '@/lib/http';
import { HttpError } from '@/lib/auth';
import { paginate, splitChapters } from '@/lib/paginate';
import { savePrivate } from '@/lib/storage';

/**
 * Upload manuscript (.docx / .txt / .md) as multipart "file", or JSON {chapters:[{title, body}]}.
 * Replaces all chapters. Book returns to draft (must be re-published / re-signed).
 */
export const POST = handle(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  await ownBook(id);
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
    await savePrivate(`manuscripts/${id}`, file.name, buf);
    parts = splitChapters(text);
  } else {
    const body = (await req.json()) as { chapters?: { title: string; body: string }[] };
    if (!body.chapters?.length) throw new HttpError(400, 'chapters required');
    parts = body.chapters;
  }
  const rows = parts.map((p, i) => ({ position: i + 1, title: p.title.slice(0, 200), pages: paginate(p.body) }));
  const pageCount = rows.reduce((s, r) => s + r.pages.length, 0);
  await tx(async (c) => {
    await c.query('delete from chapters where book_id = $1', [id]);
    for (const r of rows) await c.query('insert into chapters (book_id, position, title, pages) values ($1,$2,$3,$4)', [id, r.position, r.title, JSON.stringify(r.pages)]);
    await c.query(`update books set page_count = $2, signature = null, content_hash = null, status = case when status = 'published' then 'draft' else status end, updated_at = now() where id = $1`, [id, pageCount]);
  });
  return NextResponse.json({ chapters: rows.map((r) => ({ title: r.title, pages: r.pages.length })), page_count: pageCount });
});

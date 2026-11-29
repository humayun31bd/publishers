import { NextResponse } from 'next/server';
import { ownBook } from '@/lib/ownership';
import { handle } from '@/lib/http';
import { HttpError } from '@/lib/auth';
import { importChapters, importFile } from '@/lib/publishing';

/**
 * Upload manuscript (.docx / .pdf / .txt / .md) as multipart "file", or JSON {chapters:[{title, body}]}.
 * Replaces all chapters. Book returns to draft (must be re-published / re-signed).
 */
export const POST = handle(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  await ownBook(id);
  const ct = req.headers.get('content-type') || '';
  if (ct.includes('multipart/form-data')) {
    const file = (await req.formData()).get('file');
    if (!(file instanceof File)) throw new HttpError(400, 'file required');
    return NextResponse.json(await importFile(id, file.name, Buffer.from(await file.arrayBuffer())));
  }
  const body = (await req.json()) as { chapters?: { title: string; body: string }[] };
  if (!body.chapters?.length) throw new HttpError(400, 'chapters required');
  return NextResponse.json(await importChapters(id, body.chapters));
});

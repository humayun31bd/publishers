import { notFound } from 'next/navigation';
import { getUser, isUuid } from '@/lib/auth';
import { one, q } from '@/lib/db';
import { bookQrUrl, chapterQrUrl, qrDataUrl } from '@/lib/qr';
import PrintButton from '@/components/PrintButton';

export const dynamic = 'force-dynamic';

/** Printable QR sheet: book QR + one QR per chapter. */
export default async function QrSheet({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getUser();
  if (!isUuid(id)) notFound();
  const book = await one(`select b.id, b.title, json_build_object('user_id', a.user_id, 'pen_name', a.pen_name) as authors from books b join authors a on a.id = b.author_id where b.id = $1`, [id]);
  if (!book || !user || (book.authors?.user_id !== user.id && user.role !== 'admin')) notFound();
  const chapters = await q('select id, position, title from chapters where book_id = $1 order by position', [id]);
  const bookQr = await qrDataUrl(bookQrUrl(id));
  const chQr = await Promise.all((chapters ?? []).map(async (c) => ({ ...c, qr: await qrDataUrl(chapterQrUrl(c.id)) })));
  return (
    <div className="qr-sheet space-y-6">
      <style>{`@media print { body * { display: revert !important; } body::after { content: none !important; } header, nav, .no-print { display: none !important; } }`}</style>
      <div className="no-print flex items-center gap-3"><h1 className="text-2xl font-semibold">QR codes: {book.title}</h1><PrintButton /></div>
      <div className="card flex items-center gap-6 p-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={bookQr} alt="" className="w-48" />
        <div><div className="text-sm text-stone-500">Full book</div><div className="font-serif text-2xl">{book.title}</div><div className="text-sm">{(book as any).authors?.pen_name}</div>
          <a className="text-xs text-brand underline" href={`/api/qr/book/${id}?format=png`}>Download PNG</a></div>
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {chQr.map((c) => (
          <div key={c.id} className="card p-3 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={c.qr} alt="" className="mx-auto w-32" />
            <div className="text-xs text-stone-500">Chapter {c.position} • scan to read</div>
            <div className="text-sm font-medium">{c.title}</div>
            <a className="text-xs text-brand underline" href={`/api/qr/chapter/${c.id}?format=png`}>PNG</a>
          </div>
        ))}
      </div>
    </div>
  );
}

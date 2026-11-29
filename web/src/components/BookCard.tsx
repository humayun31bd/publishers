import Link from 'next/link';
const formatBDT = (minor: number) => `৳${(minor / 100).toLocaleString('en-BD', { minimumFractionDigits: 0 })}`;

export type BookCardData = { id: string; slug: string; title: string; cover_url: string | null; price_minor: number; authors?: { pen_name: string } | null };

export default function BookCard({ b }: { b: BookCardData }) {
  return (
    <Link href={`/books/${b.slug}`} className="group block">
      <div className="aspect-[2/3] overflow-hidden rounded-lg bg-gradient-to-br from-brand to-brand-light shadow transition group-hover:-translate-y-1 group-hover:shadow-lg">
        {b.cover_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={b.cover_url} alt={b.title} className="h-full w-full object-cover" draggable={false} />
        ) : (
          <div className="flex h-full items-center justify-center p-3 text-center font-serif text-white">{b.title}</div>
        )}
      </div>
      <div className="mt-2 line-clamp-2 text-sm font-medium">{b.title}</div>
      <div className="text-xs text-stone-500">{b.authors?.pen_name}</div>
      <div className="text-sm font-semibold text-brand">{b.price_minor ? formatBDT(b.price_minor) : 'Free'}</div>
    </Link>
  );
}

'use client';
import Link from 'next/link';
import { bdt, STATUS_STYLE, useAdmin, useCan, useLoad } from '../_lib';

type Stats = {
  books: { total: number; published: number; draft: number; review: number; free: number };
  authors?: number; publishers?: number; users?: number; paid_orders?: number; revenue_minor?: number;
  recent: { id: string; title: string; status: string; updated_at: string }[];
};

export default function Dashboard() {
  const { user } = useAdmin();
  const can = useCan();
  const { data, error } = useLoad<Stats>('/api/admin/stats');
  if (error) return <p className="text-red-600">{error}</p>;
  if (!data) return <p className="text-stone-500">Loading…</p>;
  const tiles: [string, string | number, string?][] = [
    ['Books', data.books.total, '/admin/books'],
    ['Published', data.books.published, '/admin/books?status=published'],
    ['Drafts', data.books.draft, '/admin/books?status=draft'],
    ['In review', data.books.review, '/admin/books?status=review'],
    ['Free books', data.books.free],
  ];
  if (data.authors !== undefined) tiles.push(['Authors', data.authors, '/admin/authors'], ['Publishers', data.publishers!, '/admin/publishers'], ['Users', data.users!, can('users', 'read') ? '/admin/users' : undefined], ['Paid orders', data.paid_orders!], ['Revenue', bdt(Number(data.revenue_minor))]);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Dashboard</h1>
          <p className="text-sm text-stone-500">Welcome, {user.full_name || user.email}</p>
        </div>
        {can('books', 'create') && <Link href="/admin/books/new" className="btn ml-auto">🚀 Publish a book</Link>}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {tiles.map(([label, value, href]) => {
          const inner = <><div className="text-xs text-stone-500">{label}</div><div className="mt-1 text-2xl font-semibold">{value}</div></>;
          return href ? <Link key={label} href={href} className="card p-4 hover:ring-brand">{inner}</Link> : <div key={label} className="card p-4">{inner}</div>;
        })}
      </div>
      <div className="card">
        <div className="border-b px-4 py-3 font-medium">Recently updated books</div>
        <div className="divide-y">
          {data.recent.map((b) => (
            <Link key={b.id} href={`/admin/books/${b.id}`} className="flex items-center justify-between px-4 py-3 hover:bg-stone-50">
              <span className="truncate">{b.title}</span>
              <span className={`badge ${STATUS_STYLE[b.status]}`}>{b.status}</span>
            </Link>
          ))}
          {!data.recent.length && <p className="p-4 text-sm text-stone-500">No books yet.</p>}
        </div>
      </div>
    </div>
  );
}

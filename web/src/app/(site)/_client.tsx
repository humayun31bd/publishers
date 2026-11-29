'use client';
import Link from 'next/link';
import { useState } from 'react';
import { SubmitModal } from '@/components/SubmitModal';

export default function HomeClient({ authors, featured }: { authors: any[]; featured: any }) {
  const [modal, setModal] = useState(false);

  return (
    <div className="space-y-16 pb-12">
      <SubmitModal open={modal} onClose={() => setModal(false)} />

      {/* Hero: Living Library Prestige + Mosaic Story */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#14213D] via-[#1E293B] to-[#0E1525] p-8 text-white md:p-16 shadow-2xl">
        <div className="absolute -right-20 -top-20 h-96 w-96 rounded-full bg-brand/20 blur-3xl pointer-events-none" />
        <div className="relative z-10 max-w-2xl space-y-6">
          <div className="inline-block rounded-full bg-[#B8913A]/20 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-[#B8913A]">
            ARGG Publications • Est. 2025
          </div>
          <h1 className="font-serif text-4xl font-bold tracking-tight md:text-6xl leading-tight">
            Every Great Library Began With a Single Voice.
          </h1>
          <p className="text-lg text-stone-300 leading-relaxed font-sans">
            From Helpless Individual to Distinct Unity of the Collective Strength. We turn individual manuscripts into meticulously edited, signed, and distributed works of lasting value.
          </p>
          <div className="flex flex-wrap items-center gap-4 pt-2">
            <Link href="/books" className="rounded-xl bg-[#B8913A] px-6 py-3 font-medium text-stone-950 shadow-lg hover:bg-[#c9a227] transition">
              Explore Our Books
            </Link>
            <button onClick={() => setModal(true)} className="rounded-xl border border-stone-400 px-6 py-3 font-medium text-white hover:bg-white/10 transition">
              Submit Your Manuscript
            </button>
          </div>
        </div>
      </section>

      {/* Trust Strip */}
      <section className="grid grid-cols-2 gap-4 sm:grid-cols-4 text-center">
        {[
          ['📚', 'Digitally Signed', 'Ed25519 cryptography'],
          ['✍️', 'Independent Authors', 'Curated voices'],
          ['⚡', 'Chapter-wise QR', 'Instant feedback & comments'],
          ['🛡️', 'Anti-Piracy Reader', 'Protected canvas rendering'],
        ].map(([icon, title, sub]) => (
          <div key={title} className="card p-5 space-y-1">
            <div className="text-2xl">{icon}</div>
            <div className="font-semibold text-sm">{title}</div>
            <div className="text-xs text-stone-500">{sub}</div>
          </div>
        ))}
      </section>

      {/* Audience Router */}
      <section className="space-y-4">
        <h2 className="font-serif text-2xl font-bold text-center">Who Are You?</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Link href="/books" className="card p-6 space-y-2 hover:border-brand transition group">
            <div className="text-3xl">📖</div>
            <h3 className="font-semibold group-hover:text-brand">Readers</h3>
            <p className="text-sm text-stone-500">Discover digitally signed books, free reads, and chapter discussions.</p>
          </Link>
          <div onClick={() => setModal(true)} className="card p-6 space-y-2 hover:border-brand transition cursor-pointer group">
            <div className="text-3xl">✍️</div>
            <h3 className="font-semibold group-hover:text-brand">Authors</h3>
            <p className="text-sm text-stone-500">Publish your manuscript with editing, design, and global distribution.</p>
          </div>
          <Link href="/authors" className="card p-6 space-y-2 hover:border-brand transition group">
            <div className="text-3xl">🏢</div>
            <h3 className="font-semibold group-hover:text-brand">Institutions</h3>
            <p className="text-sm text-stone-500">Academic catalogs, bulk ordering, and curriculum partnerships.</p>
          </Link>
          <Link href="/books" className="card p-6 space-y-2 hover:border-brand transition group">
            <div className="text-3xl">🛍️</div>
            <h3 className="font-semibold group-hover:text-brand">Bookstores</h3>
            <p className="text-sm text-stone-500">Wholesale orders, signed copies, and direct supply.</p>
          </Link>
        </div>
      </section>

      {/* Featured / New Releases */}
      <section className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-2xl font-bold">Featured Catalog</h2>
          <Link href="/books" className="text-sm font-medium text-brand hover:underline">View all books →</Link>
        </div>
        <div className="card p-12 text-center space-y-3 bg-stone-50 dark:bg-stone-900">
          <div className="text-4xl">📚</div>
          <h3 className="text-lg font-semibold">No books currently published</h3>
          <p className="text-sm text-stone-500 max-w-md mx-auto">Use the Admin Studio or publish a book via manuscript upload to populate the catalogue.</p>
          <Link href="/admin/books/new" className="btn inline-flex mt-2">Publish a book now</Link>
        </div>
      </section>

      {/* The Author's Journey */}
      <section className="card p-8 space-y-6 bg-gradient-to-r from-emerald-950/10 via-brand/5 to-transparent">
        <div className="max-w-xl space-y-2">
          <span className="text-xs font-semibold uppercase tracking-widest text-brand">The Author's Journey</span>
          <h2 className="font-serif text-2xl font-bold">Your Story Was Never Meant to Stand Alone.</h2>
          <p className="text-sm text-stone-600 dark:text-stone-300">From first draft to bookstore shelf, ARGG's editors, designers, and digital specialists walk every step with you.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-3 md:grid-cols-6 text-center">
          {[
            ['1. Submit', 'Send manuscript'],
            ['2. Review', 'Editorial assessment'],
            ['3. Edit', 'Line & structural edit'],
            ['4. Design', 'Cover & interior layout'],
            ['5. Sign', 'Ed25519 digital seal'],
            ['6. Distribute', 'Global & QR access'],
          ].map(([step, desc]) => (
            <div key={step} className="card p-4 space-y-1 bg-white dark:bg-stone-900">
              <div className="font-semibold text-brand text-sm">{step}</div>
              <div className="text-xs text-stone-500">{desc}</div>
            </div>
          ))}
        </div>
        <div className="text-center pt-2">
          <button onClick={() => setModal(true)} className="btn">Submit Your Manuscript Now</button>
        </div>
      </section>

      {/* Authors Carousel */}
      {authors.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-2xl font-bold">Featured Authors</h2>
            <Link href="/authors" className="text-sm font-medium text-brand hover:underline">All authors →</Link>
          </div>
          <div className="flex gap-4 overflow-x-auto pb-2">
            {authors.map((a: any) => (
              <Link key={a.slug} href={`/authors/${a.slug}`} className="w-28 shrink-0 text-center card p-3 hover:border-brand transition">
                <div className="mx-auto h-20 w-20 overflow-hidden rounded-full bg-stone-200 shadow">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {a.photo_url && <img src={a.photo_url} alt={a.pen_name} className="h-full w-full object-cover" />}
                </div>
                <div className="mt-2 truncate text-sm font-medium">{a.pen_name}{a.verified && <span className="text-emerald-600 ml-0.5">✓</span>}</div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

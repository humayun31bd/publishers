'use client';
import Link from 'next/link';
import { useState } from 'react';
import { SubmitModal } from '@/components/SubmitModal';
import { PreorderForm } from '@/components/PreorderForm';
import type { Lang } from '@/lib/i18n';

type Book = { id: string; slug: string; title: string; subtitle?: string | null; cover_url?: string | null; price_minor: number; print_price_minor?: number | null; page_count: number; authors?: { pen_name?: string } };
type Featured = Book & { description?: string | null; toc: { id: string; position: number; title: string }[] };

const T = {
  badge: { bn: 'ARGG পাবলিকেশন্স • প্রতিষ্ঠা ২০২৫', en: 'ARGG Publications • Est. 2025' },
  heroTitle: { bn: 'প্রতিটি মহৎ গ্রন্থাগারের শুরু একটি কণ্ঠস্বর দিয়ে।', en: 'Every Great Library Began With a Single Voice.' },
  heroSub: {
    bn: 'অসহায় ব্যক্তি থেকে সমষ্টিগত শক্তির স্বতন্ত্র ঐক্যে। আমরা প্রতিটি পাণ্ডুলিপিকে যত্নসহকারে সম্পাদিত, ডিজিটালি স্বাক্ষরিত ও স্থায়ী মূল্যের প্রকাশনায় রূপ দিই।',
    en: 'From Helpless Individual to Distinct Unity of the Collective Strength. We turn individual manuscripts into meticulously edited, signed, and distributed works of lasting value.',
  },
  explore: { bn: 'বইগুলো দেখুন', en: 'Explore Our Books' },
  preorder: { bn: 'প্রি-অর্ডার করুন', en: 'Pre-order Now' },
  submit: { bn: 'পাণ্ডুলিপি জমা দিন', en: 'Submit Your Manuscript' },
  featured: { bn: 'নির্বাচিত বই', en: 'Featured Book' },
  readFree: { bn: 'বিনামূল্যে পড়ুন', en: 'Read free' },
  details: { bn: 'বিস্তারিত', en: 'Details' },
  buyNow: { bn: 'এখনই কিনুন', en: 'Buy now' },
  printPrice: { bn: 'মুদ্রিত বই', en: 'Printed' },
  ebookPrice: { bn: 'ই-বুক', en: 'eBook' },
  chapters: { bn: 'অধ্যায়সমূহ', en: 'Chapters' },
  chapterHint: { bn: 'যেকোনো অধ্যায়ে ক্লিক করুন, অথবা মুদ্রিত বইয়ের কিউআর কোড স্ক্যান করে সরাসরি সেই অধ্যায় পড়ুন।', en: 'Click any chapter, or scan the QR code in the printed book to open that chapter directly.' },
  pages: { bn: 'পৃষ্ঠা', en: 'pages' },
  free: { bn: 'ফ্রি', en: 'Free' },
  catalog: { bn: 'প্রকাশিত বই', en: 'Published Books' },
  viewAll: { bn: 'সব বই →', en: 'View all books →' },
  noBooks: { bn: 'এখনো কোনো বই প্রকাশিত হয়নি', en: 'No books currently published' },
  who: { bn: 'আপনি কে?', en: 'Who Are You?' },
  journeyTag: { bn: 'লেখকের যাত্রা', en: "The Author's Journey" },
  journeyTitle: { bn: 'আপনার গল্প একা থাকার জন্য নয়।', en: 'Your Story Was Never Meant to Stand Alone.' },
  journeySub: { bn: 'প্রথম খসড়া থেকে পাঠকের হাত পর্যন্ত, ARGG-এর সম্পাদক, ডিজাইনার ও ডিজিটাল বিশেষজ্ঞরা প্রতিটি ধাপে আপনার পাশে।', en: "From first draft to bookstore shelf, ARGG's editors, designers, and digital specialists walk every step with you." },
  submitNow: { bn: 'এখনই পাণ্ডুলিপি জমা দিন', en: 'Submit Your Manuscript Now' },
  authorsTitle: { bn: 'নির্বাচিত লেখক', en: 'Featured Authors' },
  allAuthors: { bn: 'সব লেখক →', en: 'All authors →' },
} as const;

const TRUST = [
  ['📚', { bn: 'ডিজিটাল স্বাক্ষরিত', en: 'Digitally Signed' }, { bn: 'Ed25519 ক্রিপ্টোগ্রাফি', en: 'Ed25519 cryptography' }],
  ['✍️', { bn: 'স্বাধীন লেখক', en: 'Independent Authors' }, { bn: 'বাছাইকৃত কণ্ঠস্বর', en: 'Curated voices' }],
  ['⚡', { bn: 'অধ্যায়ভিত্তিক কিউআর', en: 'Chapter-wise QR' }, { bn: 'স্ক্যান করলেই অধ্যায়', en: 'Scan to open a chapter' }],
  ['🛡️', { bn: 'সুরক্ষিত রিডার', en: 'Anti-Piracy Reader' }, { bn: 'কপি-প্রতিরোধী পাঠ', en: 'Protected canvas rendering' }],
] as const;

const AUDIENCE = [
  ['📖', '/books', { bn: 'পাঠক', en: 'Readers' }, { bn: 'ডিজিটালি স্বাক্ষরিত বই, ফ্রি পাঠ ও অধ্যায়ভিত্তিক আলোচনা।', en: 'Discover digitally signed books, free reads, and chapter discussions.' }],
  ['✍️', null, { bn: 'লেখক', en: 'Authors' }, { bn: 'সম্পাদনা, ডিজাইন ও বিতরণসহ আপনার পাণ্ডুলিপি প্রকাশ করুন।', en: 'Publish your manuscript with editing, design, and global distribution.' }],
  ['🏢', '/authors', { bn: 'প্রতিষ্ঠান', en: 'Institutions' }, { bn: 'একাডেমিক ক্যাটালগ, বাল্ক অর্ডার ও পাঠ্যক্রম অংশীদারত্ব।', en: 'Academic catalogs, bulk ordering, and curriculum partnerships.' }],
  ['🛍️', '/books', { bn: 'বইয়ের দোকান', en: 'Bookstores' }, { bn: 'পাইকারি অর্ডার, স্বাক্ষরিত কপি ও সরাসরি সরবরাহ।', en: 'Wholesale orders, signed copies, and direct supply.' }],
] as const;

const STEPS = [
  [{ bn: '১. জমা', en: '1. Submit' }, { bn: 'পাণ্ডুলিপি পাঠান', en: 'Send manuscript' }],
  [{ bn: '২. পর্যালোচনা', en: '2. Review' }, { bn: 'সম্পাদকীয় মূল্যায়ন', en: 'Editorial assessment' }],
  [{ bn: '৩. সম্পাদনা', en: '3. Edit' }, { bn: 'ভাষা ও কাঠামো', en: 'Line & structural edit' }],
  [{ bn: '৪. ডিজাইন', en: '4. Design' }, { bn: 'প্রচ্ছদ ও অঙ্গসজ্জা', en: 'Cover & interior layout' }],
  [{ bn: '৫. স্বাক্ষর', en: '5. Sign' }, { bn: 'Ed25519 ডিজিটাল সিল', en: 'Ed25519 digital seal' }],
  [{ bn: '৬. বিতরণ', en: '6. Distribute' }, { bn: 'অনলাইন ও কিউআর', en: 'Global & QR access' }],
] as const;

function Cover({ b, className = '' }: { b: Book; className?: string }) {
  return b.cover_url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={b.cover_url} alt={b.title} className={`object-cover ${className}`} />
  ) : (
    <div className={`flex items-center justify-center bg-gradient-to-br from-[#14213D] to-[#0f5132] p-3 text-center font-serif text-sm font-bold leading-snug text-[#E9D8A6] ${className}`}>{b.title}</div>
  );
}

export default function HomeClient({ lang, authors, books, featured }: { lang: Lang; authors: any[]; books: Book[]; featured: Featured | null }) {
  const [modal, setModal] = useState(false);
  const L = (o: { bn: string; en: string }) => o[lang];
  const tx = (k: keyof typeof T) => T[k][lang];
  const others = books.filter((b) => b.id !== featured?.id);

  return (
    <div className="space-y-16 pb-12">
      <SubmitModal open={modal} onClose={() => setModal(false)} />

      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#14213D] via-[#1E293B] to-[#0E1525] p-8 text-white shadow-2xl md:p-16">
        <div className="pointer-events-none absolute -right-20 -top-20 h-96 w-96 rounded-full bg-brand/20 blur-3xl" />
        <div className="relative z-10 max-w-2xl space-y-6">
          <div className="inline-block rounded-full bg-[#B8913A]/20 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-[#B8913A]">{tx('badge')}</div>
          <h1 className="font-serif text-4xl font-bold leading-tight tracking-tight md:text-6xl">{tx('heroTitle')}</h1>
          <p className="text-lg leading-relaxed text-stone-300">{tx('heroSub')}</p>
          <div className="flex flex-wrap items-center gap-4 pt-2">
            <Link href="/books" className="rounded-xl bg-[#B8913A] px-6 py-3 font-medium text-stone-950 shadow-lg transition hover:bg-[#c9a227]">{tx('explore')}</Link>
            <a href="#preorder" className="rounded-xl bg-white px-6 py-3 font-medium text-stone-950 shadow-lg transition hover:bg-stone-200">{tx('preorder')}</a>
            {featured && featured.price_minor > 0 && <Link href={`/order?book=${featured.id}`} className="rounded-xl bg-emerald-600 px-6 py-3 font-medium text-white shadow-lg transition hover:bg-emerald-500">{tx('buyNow')}</Link>}
            <button onClick={() => setModal(true)} className="rounded-xl border border-stone-400 px-6 py-3 font-medium text-white transition hover:bg-white/10">{tx('submit')}</button>
          </div>
        </div>
      </section>

      {/* Pre-order entry form */}
      <PreorderForm lang={lang} defaultBookId={featured?.id} books={books.map((b) => ({ id: b.id, title: b.title, price_minor: b.price_minor, print_price_minor: b.print_price_minor }))} />

      {/* Featured book with chapter list */}
      {featured && (
        <section className="space-y-4">
          <h2 className="font-serif text-2xl font-bold">{tx('featured')}</h2>
          <div className="card grid gap-6 p-6 md:grid-cols-[200px_1fr]">
            <Cover b={featured} className="aspect-[2/3] w-full rounded-xl shadow-lg" />
            <div className="space-y-3">
              <h3 className="font-serif text-2xl font-bold leading-snug">{featured.title}</h3>
              {featured.subtitle && <p className="text-stone-600 dark:text-stone-300">{featured.subtitle}</p>}
              <p className="text-sm text-stone-500">
                {featured.authors?.pen_name} • {featured.toc.length} {tx('chapters')} • {featured.page_count} {tx('pages')}
                {featured.price_minor === 0 && <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">{tx('free')}</span>}
              </p>
              <div className="flex flex-wrap gap-3">
                {featured.price_minor === 0 ? (
                  <Link href={`/read/${featured.id}`} className="btn">{tx('readFree')}</Link>
                ) : (
                  <>
                    <span className="self-center text-lg font-bold text-brand">{tx('printPrice')} ৳{((featured.print_price_minor ?? featured.price_minor) / 100).toLocaleString()} <span className="text-stone-400">•</span> {tx('ebookPrice')} ৳{(featured.price_minor / 100).toLocaleString()}</span>
                    <Link href={`/order?book=${featured.id}`} className="btn">{tx('buyNow')}</Link>
                    <a href="#preorder" className="rounded-xl border px-4 py-2 text-sm font-medium hover:border-brand">{tx('preorder')}</a>
                  </>
                )}
                <Link href={`/books/${encodeURIComponent(featured.slug)}`} className="rounded-xl border px-4 py-2 text-sm font-medium hover:border-brand">{tx('details')}</Link>
              </div>
              <p className="text-xs text-stone-500">{tx('chapterHint')}</p>
              <ol className="grid max-h-80 gap-1 overflow-y-auto pr-1 sm:grid-cols-2">
                {featured.toc.map((c) => (
                  <li key={c.id}>
                    <Link href={`/read/${featured.id}?c=${c.id}`} className="block rounded-lg px-3 py-2 text-sm hover:bg-stone-100 dark:hover:bg-stone-800">{c.title}</Link>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>
      )}

      {/* Trust strip */}
      <section className="grid grid-cols-2 gap-4 text-center sm:grid-cols-4">
        {TRUST.map(([icon, title, sub]) => (
          <div key={title.en} className="card space-y-1 p-5">
            <div className="text-2xl">{icon}</div>
            <div className="text-sm font-semibold">{L(title)}</div>
            <div className="text-xs text-stone-500">{L(sub)}</div>
          </div>
        ))}
      </section>

      {/* Catalogue */}
      <section className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-2xl font-bold">{tx('catalog')}</h2>
          <Link href="/books" className="text-sm font-medium text-brand hover:underline">{tx('viewAll')}</Link>
        </div>
        {books.length === 0 ? (
          <div className="card p-12 text-center text-stone-500">{tx('noBooks')}</div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {(others.length ? others : books).map((b) => (
              <Link key={b.id} href={`/books/${encodeURIComponent(b.slug)}`} className="group space-y-2">
                <Cover b={b} className="aspect-[2/3] w-full rounded-lg shadow transition group-hover:shadow-lg" />
                <div className="line-clamp-2 text-sm font-medium group-hover:text-brand">{b.title}</div>
                <div className="text-xs text-stone-500">{b.price_minor === 0 ? tx('free') : `৳${(b.price_minor / 100).toLocaleString()}`}</div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Audience router */}
      <section className="space-y-4">
        <h2 className="text-center font-serif text-2xl font-bold">{tx('who')}</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {AUDIENCE.map(([icon, href, title, sub]) => {
            const inner = (
              <>
                <div className="text-3xl">{icon}</div>
                <h3 className="font-semibold group-hover:text-brand">{L(title)}</h3>
                <p className="text-sm text-stone-500">{L(sub)}</p>
              </>
            );
            return href ? (
              <Link key={title.en} href={href} className="card group space-y-2 p-6 transition hover:border-brand">{inner}</Link>
            ) : (
              <button key={title.en} onClick={() => setModal(true)} className="card group space-y-2 p-6 text-left transition hover:border-brand">{inner}</button>
            );
          })}
        </div>
      </section>

      {/* Author's journey */}
      <section className="card space-y-6 bg-gradient-to-r from-emerald-950/10 via-brand/5 to-transparent p-8">
        <div className="max-w-xl space-y-2">
          <span className="text-xs font-semibold uppercase tracking-widest text-brand">{tx('journeyTag')}</span>
          <h2 className="font-serif text-2xl font-bold">{tx('journeyTitle')}</h2>
          <p className="text-sm text-stone-600 dark:text-stone-300">{tx('journeySub')}</p>
        </div>
        <div className="grid gap-4 text-center sm:grid-cols-3 md:grid-cols-6">
          {STEPS.map(([step, desc]) => (
            <div key={step.en} className="card space-y-1 bg-white p-4 dark:bg-stone-900">
              <div className="text-sm font-semibold text-brand">{L(step)}</div>
              <div className="text-xs text-stone-500">{L(desc)}</div>
            </div>
          ))}
        </div>
        <div className="pt-2 text-center">
          <button onClick={() => setModal(true)} className="btn">{tx('submitNow')}</button>
        </div>
      </section>

      {/* Authors */}
      {authors.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-2xl font-bold">{tx('authorsTitle')}</h2>
            <Link href="/authors" className="text-sm font-medium text-brand hover:underline">{tx('allAuthors')}</Link>
          </div>
          <div className="flex gap-4 overflow-x-auto pb-2">
            {authors.map((a: any) => (
              <Link key={a.slug} href={`/authors/${a.slug}`} className="card w-28 shrink-0 p-3 text-center transition hover:border-brand">
                <div className="mx-auto h-20 w-20 overflow-hidden rounded-full bg-stone-200 shadow">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {a.photo_url && <img src={a.photo_url} alt={a.pen_name} className="h-full w-full object-cover" />}
                </div>
                <div className="mt-2 truncate text-sm font-medium">{a.pen_name}{a.verified && <span className="ml-0.5 text-emerald-600">✓</span>}</div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

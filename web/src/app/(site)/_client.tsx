'use client';
import Link from 'next/link';
import { useState } from 'react';
import { SubmitModal } from '@/components/SubmitModal';
import { PreorderForm } from '@/components/PreorderForm';
import { useSite } from '@/components/SiteProvider';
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
  preorder: { bn: 'বই অর্ডার করুন', en: 'Order Book' },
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

export default function HomeClient({ lang, authors, books, featured, preorderEnabled = false }: { lang: Lang; authors: any[]; books: Book[]; featured: Featured | null; preorderEnabled?: boolean }) {
  const [modal, setModal] = useState(false);
  const site = useSite();
  const S = site.sections;
  const L = (o: { bn: string; en: string }) => o[lang] || o.bn;
  const tx = (k: keyof typeof T) => T[k][lang];
  const others = books.filter((b) => b.id !== featured?.id);
  const heading = (eyebrow: string, title: string, href?: string, link?: string) => (
    <div className="flex items-end justify-between gap-4">
      <div className="space-y-3">
        <div className="eyebrow">{eyebrow}</div>
        <h2 className="display text-3xl text-ink dark:text-white md:text-4xl">{title}</h2>
        <div className="hairline" />
      </div>
      {href && <Link href={href} className="shrink-0 text-sm font-medium text-ink/70 underline-offset-4 hover:text-gold hover:underline dark:text-white/70">{link}</Link>}
    </div>
  );

  return (
    <div className="space-y-24 pb-12">
      <SubmitModal open={modal} onClose={() => setModal(false)} />

      {/* Hero: full-bleed ink with gold glow and floating cover */}
      <section className="relative -mx-4 -mt-6 overflow-hidden bg-ink text-white sm:-mx-6">
        {site.hero.image_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={site.hero.image_url} alt="" className="absolute inset-0 h-full w-full object-cover opacity-20" />
        )}
        <div className="pointer-events-none absolute -right-40 -top-40 h-[36rem] w-[36rem] rounded-full bg-gold/20 blur-[120px]" />
        <div className="pointer-events-none absolute -bottom-40 -left-20 h-96 w-96 rounded-full bg-brand/40 blur-[120px]" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,.06)_1px,transparent_0)] [background-size:28px_28px]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-6 py-20 md:grid-cols-[1.25fr_1fr] md:py-28">
          <div className="space-y-8">
            <div className="inline-flex items-center gap-3 rounded-full border border-gold/30 bg-white/5 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-luxe text-gold">
              <span className="h-1.5 w-1.5 rounded-full bg-gold" />{L(site.hero.badge)}
            </div>
            <h1 className="display text-4xl text-white md:text-6xl lg:text-7xl">{L(site.hero.title)}</h1>
            <p className="max-w-xl text-lg leading-relaxed text-white/70">{L(site.hero.subtitle)}</p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link href={featured && featured.price_minor > 0 ? `/order?book=${featured.id}` : '/order'} className="btn-gold">{L(site.hero.primary_cta)} →</Link>
              <Link href="/books" className="btn-ghost">{L(site.hero.secondary_cta)}</Link>
              <button onClick={() => setModal(true)} className="text-sm font-medium text-white/60 underline-offset-4 transition hover:text-gold hover:underline">{tx('submit')}</button>
            </div>
          </div>
          {featured && (
            <Link href={`/order?book=${featured.id}`} className="group relative mx-auto block w-full max-w-xs">
              <div className="absolute -inset-6 rounded-[2rem] border border-gold/20" />
              <div className="absolute -inset-12 rounded-[2.5rem] border border-gold/10" />
              <Cover b={featured} className="relative aspect-[2/3] w-full rounded-lg shadow-luxe transition duration-700 group-hover:-translate-y-2 group-hover:rotate-[-1deg]" />
              {featured.price_minor > 0 && (
                <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-white px-5 py-2 text-sm font-semibold text-ink shadow-xl">
                  {tx('printPrice')} ৳{((featured.print_price_minor ?? featured.price_minor) / 100).toLocaleString()} <span className="text-gold">✦</span> {tx('ebookPrice')} ৳{(featured.price_minor / 100).toLocaleString()}
                </div>
              )}
            </Link>
          )}
        </div>
        <div className="h-px bg-gradient-to-r from-transparent via-gold/60 to-transparent" />
      </section>

      {/* Pre-order entry form: hidden unless an admin enables it in /admin/settings */}
      {preorderEnabled && <PreorderForm lang={lang} defaultBookId={featured?.id} books={books.map((b) => ({ id: b.id, title: b.title, price_minor: b.price_minor, print_price_minor: b.print_price_minor }))} />}

      {/* Trust strip */}
      {S.trust && (
        <section className="grid grid-cols-2 divide-x divide-y divide-ink/10 overflow-hidden rounded-2xl border border-ink/10 bg-white dark:divide-white/10 dark:border-white/10 dark:bg-stone-900 sm:grid-cols-4 sm:divide-y-0">
          {TRUST.map(([icon, title, sub]) => (
            <div key={title.en} className="space-y-2 p-7 text-center">
              <div className="text-2xl">{icon}</div>
              <div className="font-serif text-lg font-semibold text-ink dark:text-white">{L(title)}</div>
              <div className="text-xs uppercase tracking-widest text-stone-500">{L(sub)}</div>
            </div>
          ))}
        </section>
      )}

      {/* Featured book with chapter list */}
      {S.featured && featured && (
        <section className="space-y-8">
          {heading(tx('featured'), featured.title)}
          <div className="grid gap-10 rounded-3xl bg-white p-8 shadow-luxe dark:bg-stone-900 md:grid-cols-[240px_1fr] md:p-12">
            <Cover b={featured} className="aspect-[2/3] w-full rounded-lg shadow-2xl" />
            <div className="space-y-5">
              {featured.subtitle && <p className="font-serif text-xl italic text-stone-600 dark:text-stone-300">{featured.subtitle}</p>}
              <p className="text-sm uppercase tracking-widest text-stone-500">
                {featured.authors?.pen_name} · {featured.toc.length} {tx('chapters')} · {featured.page_count} {tx('pages')}
                {featured.price_minor === 0 && <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">{tx('free')}</span>}
              </p>
              <div className="flex flex-wrap items-center gap-3">
                {featured.price_minor === 0 ? (
                  <Link href={`/read/${featured.id}`} className="btn">{tx('readFree')}</Link>
                ) : (
                  <Link href={`/order?book=${featured.id}`} className="btn">{tx('buyNow')}</Link>
                )}
                <Link href={`/books/${encodeURIComponent(featured.slug)}`} className="btn-outline">{tx('details')}</Link>
              </div>
              <p className="text-xs text-stone-500">{tx('chapterHint')}</p>
              <ol className="grid max-h-80 gap-px overflow-y-auto rounded-xl border border-ink/10 bg-ink/5 dark:border-white/10 sm:grid-cols-2">
                {featured.toc.map((c, i) => (
                  <li key={c.id} className="bg-white dark:bg-stone-900">
                    <Link href={`/read/${featured.id}?c=${c.id}`} className="flex gap-3 px-4 py-3 text-sm transition hover:bg-paper hover:text-brand dark:hover:bg-stone-800">
                      <span className="font-serif text-gold">{String(i + 1).padStart(2, '0')}</span>{c.title}
                    </Link>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>
      )}

      {/* Catalogue */}
      {S.catalog && (
        <section className="space-y-8">
          {heading(lang === 'bn' ? 'সংগ্রহ' : 'Collection', tx('catalog'), '/books', tx('viewAll'))}
          {books.length === 0 ? (
            <div className="card p-12 text-center text-stone-500">{tx('noBooks')}</div>
          ) : (
            <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:grid-cols-5">
              {(others.length ? others : books).map((b) => (
                <Link key={b.id} href={`/books/${encodeURIComponent(b.slug)}`} className="group space-y-3">
                  <Cover b={b} className="aspect-[2/3] w-full rounded-md shadow-lg transition duration-500 group-hover:-translate-y-1 group-hover:shadow-luxe" />
                  <div className="line-clamp-2 font-serif text-lg font-semibold leading-snug group-hover:text-brand">{b.title}</div>
                  <div className="text-xs uppercase tracking-widest text-gold">{b.price_minor === 0 ? tx('free') : `৳${(b.price_minor / 100).toLocaleString()}`}</div>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Audience router */}
      {S.audience && (
        <section className="space-y-8">
          <div className="space-y-3 text-center">
            <div className="eyebrow">ARGG</div>
            <h2 className="display text-3xl text-ink dark:text-white md:text-4xl">{tx('who')}</h2>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {AUDIENCE.map(([icon, href, title, sub]) => {
              const inner = (
                <>
                  <div className="flex h-12 w-12 items-center justify-center rounded-full border border-gold/40 text-2xl">{icon}</div>
                  <h3 className="font-serif text-xl font-semibold text-ink group-hover:text-brand dark:text-white">{L(title)}</h3>
                  <p className="text-sm leading-relaxed text-stone-500">{L(sub)}</p>
                  <span className="text-sm text-gold transition group-hover:translate-x-1">→</span>
                </>
              );
              const cls = 'group space-y-4 rounded-2xl border border-ink/10 bg-white p-7 text-left transition duration-300 hover:-translate-y-1 hover:border-gold/50 hover:shadow-luxe dark:border-white/10 dark:bg-stone-900';
              return href ? <Link key={title.en} href={href} className={cls}>{inner}</Link> : <button key={title.en} onClick={() => setModal(true)} className={cls}>{inner}</button>;
            })}
          </div>
        </section>
      )}

      {/* Author's journey */}
      {S.journey && (
        <section className="relative -mx-4 overflow-hidden bg-ink px-6 py-20 text-white sm:-mx-6">
          <div className="pointer-events-none absolute right-0 top-0 h-80 w-80 rounded-full bg-gold/10 blur-[100px]" />
          <div className="relative mx-auto max-w-7xl space-y-12">
            <div className="max-w-2xl space-y-4">
              <div className="eyebrow">{tx('journeyTag')}</div>
              <h2 className="display text-3xl md:text-5xl">{tx('journeyTitle')}</h2>
              <p className="text-white/60">{tx('journeySub')}</p>
            </div>
            <div className="grid gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 sm:grid-cols-3 md:grid-cols-6">
              {STEPS.map(([step, desc]) => (
                <div key={step.en} className="space-y-2 bg-ink p-6">
                  <div className="font-serif text-lg text-gold">{L(step)}</div>
                  <div className="text-xs text-white/60">{L(desc)}</div>
                </div>
              ))}
            </div>
            <button onClick={() => setModal(true)} className="btn-gold">{tx('submitNow')} →</button>
          </div>
        </section>
      )}

      {/* Authors */}
      {S.authors && authors.length > 0 && (
        <section className="space-y-8">
          {heading(lang === 'bn' ? 'কণ্ঠস্বর' : 'Voices', tx('authorsTitle'), '/authors', tx('allAuthors'))}
          <div className="flex gap-6 overflow-x-auto pb-2">
            {authors.map((a: any) => (
              <Link key={a.slug} href={`/authors/${a.slug}`} className="group w-32 shrink-0 text-center">
                <div className="mx-auto h-28 w-28 overflow-hidden rounded-full bg-stone-200 ring-2 ring-gold/30 ring-offset-4 ring-offset-paper transition group-hover:ring-gold dark:ring-offset-stone-950">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {a.photo_url && <img src={a.photo_url} alt={a.pen_name} className="h-full w-full object-cover" />}
                </div>
                <div className="mt-3 truncate font-serif text-base font-semibold">{a.pen_name}{a.verified && <span className="ml-0.5 text-gold">✓</span>}</div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

import { cookies } from 'next/headers';
import { listBooks } from '@/lib/books';
import { LANG_COOKIE, normalizeLang } from '@/lib/i18n';
import { PreorderForm } from '@/components/PreorderForm';
import { getSiteContent } from '@/lib/site-content';
import { telLabel } from '@/lib/site-schema';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'বই অর্ডার করুন | Order book' };

const PWYW_UNTIL = new Date('2027-01-06T00:00:00+06:00');

/** Guest checkout: no login. Payment is confirmed by staff in /admin/orders. Texts and contacts come from /admin/site. */
export default async function OrderPage({ searchParams }: { searchParams: Promise<{ book?: string }> }) {
  const lang = normalizeLang((await cookies()).get(LANG_COOKIE)?.value);
  const { book } = await searchParams;
  const [books, site] = await Promise.all([listBooks({ limit: 100 }), getSiteContent()]);
  const L = (o: { bn: string; en: string }) => o[lang] || o.bn;
  const wa = (text: string) => `https://wa.me/${site.contact.whatsapp}?text=${encodeURIComponent(text)}`;
  const phones = [site.contact.phone1, site.contact.phone2].filter(Boolean);
  const b: any = books.find((x: any) => x.id === book) ?? books.find((x: any) => x.price_minor > 0) ?? books[0];
  const title = b?.title ?? 'বই';
  const ebook = (b?.price_minor ?? 0) / 100;
  const print = ((b?.print_price_minor ?? b?.price_minor) ?? 0) / 100;
  const bn = (n: number) => n.toLocaleString('bn-BD');
  const pwyw = site.offer.enabled && Date.now() < PWYW_UNTIL.getTime();
  const primary = 'block rounded-full bg-brand p-3 text-center font-medium text-white shadow-sm transition hover:brightness-110';
  const ghost = 'block rounded-full border border-brand/40 p-3 text-center font-medium text-brand transition hover:bg-brand/5 dark:text-emerald-300';

  return (
    <div className="-mx-4 -mt-6 bg-paper pb-10 text-ink dark:bg-stone-950 dark:text-stone-100 sm:-mx-6">
      {b?.cover_url && (
        <header className="relative overflow-hidden bg-ink py-12">
          <div className="pointer-events-none absolute left-1/2 top-1/2 h-[28rem] w-[28rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gold/25 blur-[110px]" />
          <a href={b.cover_url} target="_blank" rel="noopener" className="relative mx-auto block w-fit" aria-label="Cover">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={b.cover_url} alt={title} className="block max-h-[min(70svh,680px)] max-w-[80vw] rounded shadow-luxe" />
          </a>
        </header>
      )}

      <main className="mx-auto w-[min(92%,760px)] text-[17px] leading-relaxed">
        <h1 className="display mt-10 text-4xl md:text-5xl">{title}</h1>
        <div className="hairline mt-5" />
        <p className="mt-5 text-[19px] text-ink/80 dark:text-stone-300">{L(site.offer.intro)}</p>

        <aside className="mt-8 space-y-4 rounded-3xl border border-gold/30 bg-white p-7 shadow-luxe dark:bg-stone-900">
          <div className="flex items-baseline justify-between gap-3">
            <b className="font-serif text-2xl">{L(site.offer.ebook_title)}</b>
            <span className="text-sm text-stone-500">নিয়মিত মূল্য <b className="text-ink dark:text-white">{bn(ebook)} টাকা</b></span>
          </div>
          {pwyw && <p className="rounded-xl bg-gold/10 p-3 text-sm">✦ {L(site.offer.ebook_text)}</p>}
          <a href="#order-form" className={primary}>ই-বুক অর্ডার করুন ↓</a>
          <a target="_blank" rel="noopener" className={ghost}
            href={wa(`আসসালামু আলাইকুম। আমি ‘${title}’ বইটির ই-বুক সংগ্রহ করতে চাই। সামর্থ্য অনুযায়ী মূল্য পরিশোধ ও ই-বুক পাওয়ার পদ্ধতি জানাবেন।`)}>
            ই-বুকের জন্য হোয়াটসঅ্যাপ করুন ↗
          </a>

          <div className="my-2 h-px bg-gradient-to-r from-transparent via-gold/40 to-transparent" />
          <div className="flex items-baseline justify-between gap-3">
            <b className="font-serif text-2xl">{L(site.offer.print_title)}</b>
            <b className="text-sm">{bn(print)} টাকা</b>
          </div>
          <a href="#order-form" className={primary}>ছাপা বই অর্ডার করুন ↓</a>
          <a target="_blank" rel="noopener" className={ghost}
            href={wa(`আসসালামু আলাইকুম। আমি ‘${title}’ বইটির ছাপা কপি ${bn(print)} টাকায় সংগ্রহ করতে চাই। সরাসরি সংগ্রহের ঠিকানা, কুরিয়ার খরচ ও মূল্য পরিশোধের নিয়ম জানাবেন।`)}>
            ছাপা বইয়ের জন্য হোয়াটসঅ্যাপ করুন ↗
          </a>

          <details className="pt-1">
            <summary className="cursor-pointer py-3 font-semibold">অর্ডারের নিয়ম ও ফোন নম্বর</summary>
            <ol className="list-decimal space-y-1 pl-6 text-sm">
              <li>নিচের ফর্মে পূর্ণ নাম, মোবাইল নম্বর, জেলা ও ঠিকানা দিন (ই-বুকের জন্য ঠিকানা লাগবে না)।</li>
              <li>বিকাশ / নগদ / ব্যাংকে টাকা পাঠিয়ে ফর্মে ট্রানজেকশন আইডি (TrxID) লিখুন।</li>
              <li>যাচাইয়ের পর ই-বুকের পড়ার লিংক ইমেইল বা হোয়াটসঅ্যাপে পাঠানো হবে। ছাপা বই পেমেন্টের পর ৭২ ঘণ্টার মধ্যে পৌঁছাবে।</li>
            </ol>
            {site.contact.whatsapp && <p className="mt-3 text-sm">অফিসের হোয়াটসঅ্যাপ · {telLabel(site.contact.whatsapp)}</p>}
            <b className="mt-2 block">বই পেতে ফোন করুন</b>
            {phones.map((p) => (
              <a key={p} href={`tel:${p}`} className="flex justify-between border-b border-ink/10 px-1 py-3 hover:bg-paper dark:border-white/10 dark:hover:bg-stone-800">
                {telLabel(p)} <span className="text-[15px] text-gold">কল করুন</span>
              </a>
            ))}
            {site.contact.email && <a href={`mailto:${site.contact.email}`} className="block px-1 py-3 hover:bg-paper dark:hover:bg-stone-800">{site.contact.email}</a>}
          </details>
        </aside>

        <a target="_blank" rel="noopener" className="mt-5 block rounded-full bg-ink p-3 text-center font-medium text-gold transition hover:brightness-125"
          href={`https://wa.me/?text=${encodeURIComponent(`*${title}*\n\n• ছাপা বই ${bn(print)} টাকা। ই-বুকের নিয়মিত মূল্য ${bn(ebook)} টাকা।${pwyw ? `\n• ${site.offer.ebook_text.bn}` : ''}\n\nhttps://publisher.arggbd.com/order`)}`}>
          হোয়াটসঅ্যাপে বার্তাসহ শেয়ার করুন ↗
        </a>
      </main>

      <div id="order-form" className="mx-auto mt-12 max-w-5xl scroll-mt-20 px-4">
        <PreorderForm mode="buy" lang={lang} defaultBookId={b?.id ?? book} books={books.map((x: any) => ({ id: x.id, title: x.title, price_minor: x.price_minor, print_price_minor: x.print_price_minor }))} />
      </div>
    </div>
  );
}

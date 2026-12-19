import { cookies } from 'next/headers';
import { listBooks } from '@/lib/books';
import { LANG_COOKIE, normalizeLang } from '@/lib/i18n';
import { PreorderForm } from '@/components/PreorderForm';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'বই অর্ডার করুন | Order book' };

const WA = '8801352439110';
const wa = (text: string) => `https://wa.me/${WA}?text=${encodeURIComponent(text)}`;
const PHONES = [
  { tel: '+8801979791375', label: '০১৯৭৯-৭৯১৩৭৫' },
  { tel: '+8801356779348', label: '০১৩৫৬-৭৭৯৩৪৮' },
];
const PWYW_UNTIL = new Date('2027-01-06T00:00:00+06:00');

/** Guest checkout: no login. Payment is confirmed by staff in /admin/orders. Layout mirrors the launch landing page. */
export default async function OrderPage({ searchParams }: { searchParams: Promise<{ book?: string }> }) {
  const lang = normalizeLang((await cookies()).get(LANG_COOKIE)?.value);
  const { book } = await searchParams;
  const books = await listBooks({ limit: 100 });
  const b: any = books.find((x: any) => x.id === book) ?? books.find((x: any) => x.price_minor > 0) ?? books[0];
  const title = b?.title ?? 'বই';
  const ebook = (b?.price_minor ?? 0) / 100;
  const print = ((b?.print_price_minor ?? b?.price_minor) ?? 0) / 100;
  const bn = (n: number) => n.toLocaleString('bn-BD');
  const pwyw = Date.now() < PWYW_UNTIL.getTime();

  return (
    <div className="-mx-4 -mt-6 bg-[#faf7ef] pb-10 text-[#133e35] sm:-mx-6">
      {b?.cover_url && (
        <header className="bg-gradient-to-br from-[#082841] to-[#124860] py-5">
          <a href={b.cover_url} target="_blank" rel="noopener" className="mx-auto block w-fit" aria-label="পুরো প্রচ্ছদ বড় করে দেখুন">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={b.cover_url} alt={title} className="block max-h-[min(74svh,720px)] max-w-[88vw] shadow-[0_8px_24px_#00152688]" />
          </a>
        </header>
      )}

      <main className="mx-auto w-[min(92%,760px)] text-[17px] leading-relaxed">
        <h1 className="mt-5 font-serif text-3xl font-bold leading-snug">{title}</h1>
        <p className="mt-3 text-[19px]">প্রিয় পাঠক, বইটি পড়ার আমন্ত্রণ রইল। পড়ে আপনার মতামত জানালে কৃতজ্ঞ থাকব। ভালো লাগলে পরিচিতদের সঙ্গেও শেয়ার করবেন।</p>

        <aside className="mt-5 space-y-3 border-l-4 border-[#ae382d] bg-[#f2ebda] px-4 py-3">
          <b>ই-বুক · নিয়মিত মূল্য {bn(ebook)} টাকা</b>
          {pwyw && <p>৫ জানুয়ারি ২০২৭ পর্যন্ত নিজের পছন্দমতো যেকোনো অঙ্ক দিয়ে পুরো ই-বুক পড়ুন। ন্যূনতম মূল্য নেই।</p>}
          <a href="#order-form" className="block rounded-lg bg-[#075840] p-3 text-center font-medium text-white hover:bg-[#06382e]">ই-বুক অর্ডার করুন ↓</a>
          <a target="_blank" rel="noopener" className="block rounded-lg border border-[#075840] p-3 text-center font-medium text-[#075840] hover:bg-[#e2eee5]"
            href={wa(`আসসালামু আলাইকুম। আমি ‘${title}’ বইটির ই-বুক সংগ্রহ করতে চাই। সামর্থ্য অনুযায়ী মূল্য পরিশোধ ও ই-বুক পাওয়ার পদ্ধতি জানাবেন।`)}>
            ই-বুকের জন্য হোয়াটসঅ্যাপ করুন ↗
          </a>

          <p className="pt-2"><b>ছাপা বই · {bn(print)} টাকা</b></p>
          <a href="#order-form" className="block rounded-lg bg-[#075840] p-3 text-center font-medium text-white hover:bg-[#06382e]">ছাপা বই অর্ডার করুন ↓</a>
          <a target="_blank" rel="noopener" className="block rounded-lg border border-[#075840] p-3 text-center font-medium text-[#075840] hover:bg-[#e2eee5]"
            href={wa(`আসসালামু আলাইকুম। আমি ‘${title}’ বইটির ছাপা কপি ${bn(print)} টাকায় সংগ্রহ করতে চাই। সরাসরি সংগ্রহের ঠিকানা, কুরিয়ার খরচ ও মূল্য পরিশোধের নিয়ম জানাবেন।`)}>
            ছাপা বইয়ের জন্য হোয়াটসঅ্যাপ করুন ↗
          </a>

          <details className="pt-1">
            <summary className="cursor-pointer py-3 font-bold">অর্ডারের নিয়ম ও ফোন নম্বর</summary>
            <ol className="list-decimal space-y-1 pl-6">
              <li>নিচের ফর্মে পূর্ণ নাম, মোবাইল নম্বর, জেলা ও ঠিকানা দিন (ই-বুকের জন্য ঠিকানা লাগবে না)।</li>
              <li>বিকাশ / নগদ / ব্যাংকে টাকা পাঠিয়ে ফর্মে ট্রানজেকশন আইডি (TrxID) লিখুন।</li>
              <li>যাচাইয়ের পর ই-বুকের পড়ার লিংক ইমেইল বা হোয়াটসঅ্যাপে পাঠানো হবে। ছাপা বই পেমেন্টের পর ৭২ ঘণ্টার মধ্যে পৌঁছাবে।</li>
            </ol>
            <p className="mt-3">অফিসের হোয়াটসঅ্যাপ · ০১৩৫২-৪৩৯১১০</p>
            <b className="mt-2 block">বই পেতে ফোন করুন</b>
            {PHONES.map((p) => (
              <a key={p.tel} href={`tel:${p.tel}`} className="flex justify-between border-b border-[#d7d7c9] px-1 py-3 hover:bg-[#e2eee5]">
                {p.label} <span className="text-[15px] text-[#983425]">কল করুন</span>
              </a>
            ))}
            <a href="mailto:publications@arggbd.com" className="block px-1 py-3 hover:bg-[#e2eee5]">publications@arggbd.com</a>
          </details>
        </aside>

        <a target="_blank" rel="noopener" className="mt-4 block rounded-lg bg-[#096348] p-3 text-center font-medium text-white"
          href={`https://wa.me/?text=${encodeURIComponent(`*${title}*\n\n• ছাপা বই ${bn(print)} টাকা। ই-বুকের নিয়মিত মূল্য ${bn(ebook)} টাকা।${pwyw ? '\n• ৫ জানুয়ারি ২০২৭ পর্যন্ত ইচ্ছা ও সামর্থ্য অনুযায়ী যেকোনো অঙ্ক দিয়ে পুরো ই-বুক পড়তে পারবেন। ন্যূনতম মূল্য নেই।' : ''}\n\nhttps://publisher.arggbd.com/order`)}`}>
          হোয়াটসঅ্যাপে বার্তাসহ শেয়ার করুন ↗
        </a>
      </main>

      <div id="order-form" className="mx-auto mt-8 max-w-5xl scroll-mt-20 px-4">
        <PreorderForm mode="buy" lang={lang} defaultBookId={b?.id ?? book} books={books.map((x: any) => ({ id: x.id, title: x.title, price_minor: x.price_minor, print_price_minor: x.print_price_minor }))} />
      </div>
    </div>
  );
}

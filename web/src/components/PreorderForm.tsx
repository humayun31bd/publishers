'use client';
import { useState } from 'react';
import type { Lang } from '@/lib/i18n';
import { PaymentDetails } from './PaymentDetails';

type BookOpt = { id: string; title: string; price_minor?: number; print_price_minor?: number | null };
/** Printed copy uses print_price_minor (falls back to price_minor); ebook uses price_minor. */
const unitFor = (b: BookOpt, format: 'print' | 'ebook' | 'both') => (format === 'ebook' ? b.price_minor : b.print_price_minor ?? b.price_minor) ?? 0;

const T = {
  buyTag: { bn: 'অর্ডার করুন', en: 'Order now' },
  buyTitle: { bn: 'বই কিনুন, লগইন ছাড়াই', en: 'Buy the book, no login needed' },
  buySub: { bn: 'ফর্মটি পূরণ করুন, নিচের ব্যাংক বা বিকাশ নম্বরে টাকা পাঠান। পেমেন্ট নিশ্চিত হলে মুদ্রিত বই কুরিয়ারে পাঠানো হবে, ডিজিটাল কপির লিংক ইমেইল বা হোয়াটসঅ্যাপে পাঠানো হবে।', en: 'Fill in the form and pay to the bank or bKash below. After payment is confirmed we ship the printed book by courier, and send the digital copy link by e-mail or WhatsApp.' },
  buySubmit: { bn: 'অর্ডার নিশ্চিত করুন', en: 'Place order' },
  total: { bn: 'মোট', en: 'Total' },
  digitalHint: { bn: 'ডিজিটাল কপির লিংক ইমেইল বা হোয়াটসঅ্যাপে পাঠানো হবে। ইমেইল দিলে দ্রুত পাবেন।', en: 'The digital copy link is sent by e-mail or WhatsApp. Add your e-mail to get it faster.' },
  tag: { bn: 'প্রি-অর্ডার', en: 'Pre-order' },
  title: { bn: 'আপনার কপি আগেই সংরক্ষণ করুন', en: 'Reserve Your Copy Early' },
  sub: { bn: 'ফর্মটি পূরণ করুন, আমাদের টিম ফোনে যোগাযোগ করে অর্ডার নিশ্চিত করবে। এখন কোনো পেমেন্ট লাগবে না।', en: 'Fill in the form and our team will call you to confirm. No payment needed now.' },
  book: { bn: 'বই', en: 'Book' },
  otherBook: { bn: 'অন্য বই (নাম লিখুন)', en: 'Other book (type title)' },
  bookTitle: { bn: 'বইয়ের নাম', en: 'Book title' },
  name: { bn: 'পূর্ণ নাম', en: 'Full name' },
  phone: { bn: 'মোবাইল নম্বর', en: 'Mobile number' },
  email: { bn: 'ইমেইল (ঐচ্ছিক)', en: 'Email (optional)' },
  qty: { bn: 'পরিমাণ', en: 'Quantity' },
  format: { bn: 'ধরন', en: 'Format' },
  print: { bn: 'মুদ্রিত', en: 'Print' },
  ebook: { bn: 'ই-বুক', en: 'eBook' },
  both: { bn: 'দুটোই', en: 'Both' },
  district: { bn: 'জেলা', en: 'District' },
  address: { bn: 'ডেলিভারি ঠিকানা', en: 'Delivery address' },
  note: { bn: 'মন্তব্য (ঐচ্ছিক)', en: 'Note (optional)' },
  submit: { bn: 'বই অর্ডার করুন', en: 'Order Book' },
  sending: { bn: 'পাঠানো হচ্ছে...', en: 'Sending...' },
  thanks: { bn: 'ধন্যবাদ! আপনার প্রি-অর্ডার গ্রহণ করা হয়েছে। শীঘ্রই আমরা যোগাযোগ করব।', en: 'Thank you! Your pre-order was received. We will contact you shortly.' },
  again: { bn: 'আরেকটি অর্ডার', en: 'Another order' },
  buyThanks: { bn: 'ধন্যবাদ! আপনার অর্ডার গ্রহণ করা হয়েছে। পেমেন্ট যাচাইয়ের পর আমরা যোগাযোগ করব।', en: 'Thank you! Your order was received. We will contact you after verifying payment.' },
  required: { bn: 'প্রয়োজনীয় ঘর পূরণ করুন (নাম, মোবাইল, জেলা, ঠিকানা)', en: 'Please fill the required fields (name, mobile, district, address)' },
  orderNo: { bn: 'অর্ডার নং', en: 'Order #' },
  orderDate: { bn: 'অর্ডারের তারিখ', en: 'Order date' },
  delivery: { bn: 'ডেলিভারি', en: 'Delivery' },
  within72: { bn: 'পেমেন্টের পর ৭২ ঘণ্টার মধ্যে', en: 'Within 72 hours after payment' },
  payWarn: { bn: '⚠️ পেমেন্ট ছাড়া বই ডেলিভারি করা হবে না। আমাদের টিম পেমেন্টের জন্য আপনার সাথে যোগাযোগ করবে।', en: '⚠️ Books are not delivered without payment. Our team will contact you to collect payment.' },
  status: { bn: 'অবস্থা', en: 'Status' },
  unpaid: { bn: 'পেমেন্ট বাকি', en: 'Payment pending' },
  save: { bn: 'অর্ডার নম্বরটি সংরক্ষণ করুন।', en: 'Please keep your order number.' },
  pwyw: { bn: '৫ জানুয়ারি ২০২৭ পর্যন্ত ইচ্ছা ও সামর্থ্য অনুযায়ী যেকোনো অঙ্ক দিয়ে পুরো ই-বুক পড়তে পারবেন। ন্যূনতম মূল্য নেই।', en: 'Until 5 Jan 2027 pay any amount you wish for the full eBook. No minimum.' },
  yourPrice: { bn: 'আপনার পছন্দের মূল্য (৳)', en: 'Your price (৳)' },
  method: { bn: 'পেমেন্ট মাধ্যম', en: 'Payment method' },
  trx: { bn: 'ট্রানজেকশন আইডি (TrxID)', en: 'Transaction ID (TrxID)' },
  trxHint: { bn: 'টাকা পাঠানোর পর TrxID দিন, যাচাইয়ের পর পড়ার লিংক পাঠানো হবে। ৳0 হলে খালি রাখুন।', en: 'Enter the TrxID after sending money. We verify it and send your reading link. Leave empty for ৳0.' },
  paid: { bn: 'বিনামূল্যে নিশ্চিত', en: 'Free, confirmed' },
} as const;

const input = 'w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 dark:border-stone-700 dark:bg-stone-900';

export function PreorderForm({ lang, books, defaultBookId, mode = 'preorder' }: { lang: Lang; books: BookOpt[]; defaultBookId?: string; mode?: 'preorder' | 'buy' }) {
  const tx = (k: keyof typeof T) => T[k][lang];
  const buy = mode === 'buy';
  const [bookSel, setBookSel] = useState(books.find((b) => b.id === defaultBookId)?.id ?? books[0]?.id ?? 'other');
  const [format, setFormat] = useState<'print' | 'ebook' | 'both'>('print');
  const selBook = books.find((b) => b.id === bookSel);
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle');
  const [error, setError] = useState('');
  const pwyw = Date.now() < new Date('2027-01-06T00:00:00+06:00').getTime();
  const [receipt, setReceipt] = useState<{ order_no?: string; created_at?: string; book_title?: string; quantity?: number; total_minor?: number } | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    const f = new FormData(e.currentTarget);
    const get = (k: string) => String(f.get(k) ?? '').trim();
    const isOther = bookSel === 'other';
    const body = {
      book_id: isOther ? null : bookSel,
      book_title: isOther ? get('book_title') : books.find((b) => b.id === bookSel)?.title ?? '',
      full_name: get('full_name'),
      phone: get('phone'),
      email: get('email'),
      quantity: Number(get('quantity') || 1),
      format,
      district: get('district'),
      address: get('address'),
      note: get('note'),
      website: get('website'),
      source: buy ? 'buy_now' : 'preorder',
      amount_bdt: format === 'ebook' && pwyw && get('amount_bdt') !== '' ? Number(get('amount_bdt')) : null,
      payment_method: get('payment_method') || null,
      payment_ref: get('payment_ref'),
    };
    const needsAddress = format !== 'ebook';
    if (!body.book_title || !body.full_name || !body.phone || (needsAddress && (!body.district || !body.address))) return setError(tx('required'));
    if (!needsAddress) { body.district = body.district || 'N/A'; body.address = body.address || 'Digital copy, no delivery'; }
    setState('sending');
    try {
      const r = await fetch('/api/preorders', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.issues?.[0]?.message || j.error || 'Error');
      setReceipt({ ...j, book_title: j.book_title ?? body.book_title, quantity: j.quantity ?? body.quantity });
      setState('done');
    } catch (err) {
      setError((err as Error).message);
      setState('idle');
    }
  }

  return (
    <section id="preorder" className="card grid gap-8 overflow-hidden p-6 md:grid-cols-[1fr_1.4fr] md:p-10">
      <div className="space-y-3">
        <span className="text-xs font-semibold uppercase tracking-widest text-[#B8913A]">{tx(buy ? 'buyTag' : 'tag')}</span>
        <h2 className="font-serif text-3xl font-bold leading-tight">{tx(buy ? 'buyTitle' : 'title')}</h2>
        <p className="text-sm text-stone-600 dark:text-stone-300">{tx(buy ? 'buySub' : 'sub')}</p>
      </div>

      {state === 'done' ? (
        <div className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100">
          <p className="text-lg font-semibold">✅ {tx(buy ? 'buyThanks' : 'thanks')}</p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="font-medium">{tx('orderNo')}</dt><dd className="font-mono text-base font-bold">{receipt?.order_no ?? '-'}</dd>
            <dt className="font-medium">{tx('orderDate')}</dt><dd>{new Date(receipt?.created_at ?? Date.now()).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</dd>
            <dt className="font-medium">{tx('book')}</dt><dd>{receipt?.book_title} × {receipt?.quantity ?? 1}</dd>
            {!!receipt?.total_minor && <><dt className="font-medium">{tx('total')}</dt><dd className="font-bold">৳{(receipt.total_minor / 100).toLocaleString()}</dd></>}
            <dt className="font-medium">{tx('delivery')}</dt><dd>{tx('within72')}</dd>
            <dt className="font-medium">{tx('status')}</dt><dd><span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">{(receipt as any)?.payment_status === 'paid' ? tx('paid') : tx('unpaid')}</span></dd>
          </dl>
          <p className="rounded-xl bg-amber-50 p-3 text-sm font-medium text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">{tx('payWarn')}</p>
          <PaymentDetails lang={lang} />
          <p className="text-xs">{tx('save')}</p>
          <button onClick={() => { setReceipt(null); setState('idle'); }} className="rounded-xl border border-emerald-700 px-4 py-2 text-sm">{tx('again')}</button>
        </div>
      ) : (
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
          <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
          <label className="space-y-1 sm:col-span-2">
            <span className="text-sm font-medium">{tx('book')} *</span>
            <select value={bookSel} onChange={(e) => setBookSel(e.target.value)} className={input}>
              {books.map((b) => {
                const pr = b.print_price_minor ?? b.price_minor ?? 0, eb = b.price_minor ?? 0;
                const price = !pr && !eb ? '' : pr === eb ? ` (৳${(eb / 100).toLocaleString()})` : ` (${tx('print')} ৳${(pr / 100).toLocaleString()} / ${tx('ebook')} ৳${(eb / 100).toLocaleString()})`;
                return <option key={b.id} value={b.id}>{b.title}{price}</option>;
              })}
              <option value="other">{tx('otherBook')}</option>
            </select>
          </label>
          {bookSel === 'other' && (
            <label className="space-y-1 sm:col-span-2">
              <span className="text-sm font-medium">{tx('bookTitle')} *</span>
              <input name="book_title" required maxLength={300} className={input} />
            </label>
          )}
          <label className="space-y-1">
            <span className="text-sm font-medium">{tx('name')} *</span>
            <input name="full_name" required maxLength={120} autoComplete="name" className={input} />
          </label>
          <label className="space-y-1">
            <span className="text-sm font-medium">{tx('phone')} *</span>
            <input name="phone" type="tel" required placeholder="01XXXXXXXXX" autoComplete="tel" className={input} />
          </label>
          <label className="space-y-1">
            <span className="text-sm font-medium">{tx('email')}</span>
            <input name="email" type="email" autoComplete="email" className={input} />
          </label>
          <label className="space-y-1">
            <span className="text-sm font-medium">{tx('qty')}</span>
            <input name="quantity" type="number" min={1} max={100} defaultValue={1} className={input} />
          </label>
          <div className="space-y-1 sm:col-span-2">
            <span className="text-sm font-medium">{tx('format')}</span>
            <div className="flex gap-2">
              {(['print', 'ebook', 'both'] as const).map((v) => (
                <button type="button" key={v} onClick={() => setFormat(v)}
                  className={`flex-1 rounded-xl border px-3 py-2 text-sm font-medium transition ${format === v ? 'border-brand bg-brand text-white' : 'border-stone-300 hover:border-brand dark:border-stone-700'}`}>
                  {tx(v)}{selBook && unitFor(selBook, v) ? ` · ৳${(unitFor(selBook, v) / 100).toLocaleString()}` : ''}                </button>
              ))}
            </div>
          </div>
          {format !== 'ebook' ? (
            <>
              <label className="space-y-1">
                <span className="text-sm font-medium">{tx('district')} *</span>
                <input name="district" required maxLength={80} className={input} />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="text-sm font-medium">{tx('address')} *</span>
                <textarea name="address" required rows={2} maxLength={500} autoComplete="street-address" className={input} />
              </label>
            </>
          ) : (
            <>
              <p className="rounded-xl bg-violet-50 p-3 text-xs text-violet-900 dark:bg-violet-950/40 dark:text-violet-200 sm:col-span-2">💻 {tx('digitalHint')}</p>
              {pwyw && (
                <label className="space-y-1 sm:col-span-2">
                  <span className="text-sm font-medium">{tx('yourPrice')}</span>
                  <span className="block text-xs text-emerald-700">{tx('pwyw')}</span>
                  <input name="amount_bdt" type="number" min={0} step="1" placeholder={selBook ? String((selBook.price_minor ?? 0) / 100) : ''} className={input} />
                </label>
              )}
            </>
          )}
          <label className="space-y-1">
            <span className="text-sm font-medium">{tx('method')}</span>
            <select name="payment_method" className={input} defaultValue="bkash">
              <option value="bkash">bKash</option><option value="nagad">Nagad</option><option value="bank">Bank</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-sm font-medium">{tx('trx')}</span>
            <input name="payment_ref" maxLength={120} className={input} />
          </label>
          <p className="-mt-2 text-xs text-stone-500 sm:col-span-2">{tx('trxHint')}</p>
          <label className="space-y-1 sm:col-span-2">
            <span className="text-sm font-medium">{tx('note')}</span>
            <textarea name="note" rows={2} maxLength={1000} className={input} />
          </label>
          {error && <p className="text-sm text-red-600 sm:col-span-2">{error}</p>}
          <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200 sm:col-span-2">{tx('payWarn')} {tx('delivery')}: {tx('within72')}.</p>
          <PaymentDetails lang={lang} className="sm:col-span-2" />
          <button type="submit" disabled={state === 'sending'} className="rounded-xl bg-[#B8913A] px-6 py-3 font-medium text-stone-950 shadow-lg transition hover:bg-[#c9a227] disabled:opacity-60 sm:col-span-2">
            {state === 'sending' ? tx('sending') : tx(buy ? 'buySubmit' : 'submit')}
          </button>
        </form>
      )}
    </section>
  );
}

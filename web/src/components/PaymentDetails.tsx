'use client';
import { useState } from 'react';
import type { Lang } from '@/lib/i18n';
import { useSite } from '@/components/SiteProvider';

/** Manual payment details shown wherever a reader pays for a book (pre-order and cart). */
export const PAYMENT = {
  bank: { name: 'Uttara Bank Ltd', branch: 'Awlad Hossain Market', holder: 'Md Abdur Rahim', account: '102414100000417' },
  bkash: { number: '+8801610707085', type: 'Personal' },
} as const;

const T = {
  title: { bn: 'পেমেন্টের তথ্য', en: 'Payment details' },
  bank: { bn: 'ব্যাংক ট্রান্সফার', en: 'Bank transfer' },
  bankName: { bn: 'ব্যাংক', en: 'Bank' },
  branch: { bn: 'শাখা', en: 'Branch' },
  holder: { bn: 'হিসাবধারীর নাম', en: 'Account name' },
  account: { bn: 'হিসাব নম্বর', en: 'Account no' },
  bkash: { bn: 'বিকাশ (পার্সোনাল)', en: 'bKash (Personal)' },
  sendMoney: { bn: 'বিকাশ অ্যাপ থেকে "সেন্ড মানি" করুন', en: 'Use "Send Money" in the bKash app' },
  ref: { bn: 'রেফারেন্সে আপনার অর্ডার নম্বর বা মোবাইল নম্বর লিখুন। পেমেন্টের পর ট্রানজেকশন আইডি আমাদের জানান।', en: 'Write your order number or mobile number as the reference, and send us the transaction ID after paying.' },
  copy: { bn: 'কপি', en: 'Copy' },
  copied: { bn: 'কপি হয়েছে', en: 'Copied' },
} as const;

function CopyBtn({ value, lang }: { value: string; lang: Lang }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(value); setDone(true); setTimeout(() => setDone(false), 1500); } catch { /* manual copy */ } }}
      className="rounded-md border border-stone-300 px-2 py-0.5 text-xs hover:border-brand dark:border-stone-600">
      {done ? T.copied[lang] : T.copy[lang]}
    </button>
  );
}

export function PaymentDetails({ lang = 'bn', className = '' }: { lang?: Lang; className?: string }) {
  const tx = (k: keyof typeof T) => T[k][lang];
  const pay = useSite().payment;
  const PAYMENT = { bank: { name: pay.bank_name, branch: pay.bank_branch, holder: pay.bank_holder, account: pay.bank_account }, bkash: { number: pay.bkash } };
  const row = (label: string, value: string, copy = false) => (
    <div className="flex flex-wrap items-center justify-between gap-2 py-1">
      <dt className="text-stone-500 dark:text-stone-400">{label}</dt>
      <dd className="flex items-center gap-2 font-medium">
        <span className={copy ? 'font-mono' : ''}>{value}</span>
        {copy && <CopyBtn value={value} lang={lang} />}
      </dd>
    </div>
  );
  return (
    <section className={`rounded-2xl border border-[#B8913A]/40 bg-[#B8913A]/5 p-4 text-sm ${className}`} aria-label={tx('title')}>
      <h3 className="mb-3 font-semibold">💳 {tx('title')}</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl bg-white/70 p-3 dark:bg-stone-900/60">
          <h4 className="mb-1 font-semibold">🏦 {tx('bank')}</h4>
          <dl>
            {row(tx('bankName'), PAYMENT.bank.name)}
            {row(tx('branch'), PAYMENT.bank.branch)}
            {row(tx('holder'), PAYMENT.bank.holder)}
            {row(tx('account'), PAYMENT.bank.account, true)}
          </dl>
        </div>
        <div className="rounded-xl bg-white/70 p-3 dark:bg-stone-900/60">
          <h4 className="mb-1 font-semibold">📱 {tx('bkash')}</h4>
          <dl>{row('bKash', PAYMENT.bkash.number, true)}{pay.nagad && row('Nagad', pay.nagad, true)}</dl>
          <p className="mt-2 text-xs text-stone-500 dark:text-stone-400">{tx('sendMoney')}</p>
        </div>
      </div>
      <p className="mt-3 text-xs text-stone-600 dark:text-stone-300">{tx('ref')}</p>
    </section>
  );
}

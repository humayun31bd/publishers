// Bangla / English UI strings. Cookie `lang` = 'bn' | 'en' (default bn).
export type Lang = 'bn' | 'en';
export const LANG_COOKIE = 'lang';

const dict = {
  books: { en: 'Books', bn: 'বই' },
  authors: { en: 'Authors', bn: 'লেখক' },
  library: { en: 'Library', bn: 'লাইব্রেরি' },
  cart: { en: 'Cart', bn: 'কার্ট' },
  admin: { en: 'Admin', bn: 'অ্যাডমিন' },
  home: { en: 'Home', bn: 'হোম' },
  login: { en: 'Login', bn: 'লগইন' },
  studio: { en: 'Studio', bn: 'স্টুডিও' },
  authorStudio: { en: 'Author Studio', bn: 'লেখক স্টুডিও' },
  brand: { en: 'ARGG Publications', bn: 'ARGG পাবলিকেশন্স' },
  needHelp: { en: 'Need help? ARGG Support Center, AI assistant 24/7', bn: 'সাহায্য দরকার? ARGG সাপোর্ট সেন্টার, এআই সহকারী ২৪/৭' },
  callSupport: { en: '📞 Voice call with AI (24/7)', bn: '📞 এআই-এর সাথে ভয়েস কল (২৪/৭)' },
  videoSupport: { en: '🎥 Video call / conference', bn: '🎥 ভিডিও কল / কনফারেন্স' },
  chatSupport: { en: '💬 Chat with support', bn: '💬 সাপোর্টে চ্যাট করুন' },
  email: { en: '✉️ support@arggbd.com', bn: '✉️ support@arggbd.com' },
  read: { en: 'Read', bn: 'পড়ুন' },
  free: { en: 'Free', bn: 'ফ্রি' },
  search: { en: 'Search', bn: 'খুঁজুন' },
  allBooks: { en: 'All books', bn: 'সব বই' },
  langName: { en: 'বাংলা', bn: 'English' },
} as const;

export type Key = keyof typeof dict;
export function t(lang: Lang, key: Key): string {
  return dict[key][lang] ?? dict[key].en;
}
export function normalizeLang(v?: string | null): Lang {
  return v === 'en' ? 'en' : 'bn';
}

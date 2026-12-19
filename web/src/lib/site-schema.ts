/**
 * Website content schema (shared by server + admin UI; no DB imports here).
 * Every public text, colour, contact and section switch lives here and is editable at /admin/site.
 */
export type L = { bn: string; en: string };
const l = (bn: string, en: string): L => ({ bn, en });

export const DEFAULT_CONTENT = {
  brand: {
    name: l('ARGG পাবলিকেশন্স', 'ARGG Publications'),
    tagline: l('প্রতিষ্ঠা ২০২৫', 'Est. 2025'),
    logo_url: '',
  },
  theme: {
    ink: '#0B1220',      // deep navy, headers / hero
    brand: '#0F5132',    // primary buttons
    gold: '#C9A227',     // accent, hairlines
    paper: '#FAF7EF',    // page background
  },
  announcement: {
    enabled: true,
    text: l('৫ জানুয়ারি ২০২৭ পর্যন্ত ইচ্ছামতো মূল্যে পুরো ই-বুক পড়ুন। ন্যূনতম মূল্য নেই।', 'Until 5 Jan 2027, read the full eBook for any price you choose. No minimum.'),
    link: '/order',
  },
  hero: {
    badge: l('ARGG পাবলিকেশন্স • প্রতিষ্ঠা ২০২৫', 'ARGG Publications • Est. 2025'),
    title: l('প্রতিটি মহৎ গ্রন্থাগারের শুরু একটি কণ্ঠস্বর দিয়ে।', 'Every Great Library Began With a Single Voice.'),
    subtitle: l('একক মানুষের অসহায়ত্ব থেকে সম্মিলিত শক্তির অনন্য ঐক্যে। আমরা পাণ্ডুলিপিকে যত্নে সম্পাদিত, স্বাক্ষরিত ও বিতরণকৃত স্থায়ী মূল্যের গ্রন্থে রূপ দিই।', 'From Helpless Individual to Distinct Unity of the Collective Strength. We turn manuscripts into meticulously edited, signed, and distributed works of lasting value.'),
    primary_cta: l('বই অর্ডার করুন', 'Order Book'),
    secondary_cta: l('বইগুলো দেখুন', 'Explore Our Books'),
    image_url: '',
  },
  offer: {
    enabled: true,
    ebook_title: l('ই-বুক', 'eBook'),
    ebook_text: l('৫ জানুয়ারি ২০২৭ পর্যন্ত নিজের পছন্দমতো যেকোনো অঙ্ক দিয়ে পুরো ই-বুক পড়ুন। ন্যূনতম মূল্য নেই।', 'Until 5 Jan 2027 read the full eBook for any amount you wish. No minimum.'),
    print_title: l('ছাপা বই', 'Printed book'),
    intro: l('প্রিয় পাঠক, বইটি পড়ার আমন্ত্রণ রইল। পড়ে আপনার মতামত জানালে কৃতজ্ঞ থাকব। ভালো লাগলে পরিচিতদের সঙ্গেও শেয়ার করবেন।', 'Dear reader, you are invited to read this book. We would be grateful for your feedback, and please share it if you like it.'),
  },
  sections: {
    featured: true,
    trust: true,
    catalog: true,
    audience: true,
    journey: true,
    authors: true,
  },
  contact: {
    whatsapp: '8801352439110',
    phone1: '+8801979791375',
    phone2: '+8801356779348',
    email: 'publications@arggbd.com',
    address: l('ঢাকা, বাংলাদেশ', 'Dhaka, Bangladesh'),
  },
  payment: {
    bank_name: 'Uttara Bank Ltd',
    bank_branch: 'Awlad Hossain Market',
    bank_holder: 'Md Abdur Rahim',
    bank_account: '102414100000417',
    bkash: '+8801610707085',
    nagad: '',
  },
  social: { facebook: '', youtube: '', x: '', linkedin: '' },
  footer: {
    about: l('ডিজিটাল স্বাক্ষরিত বই, অধ্যায়ভিত্তিক কিউআর ও সুরক্ষিত রিডার। বাংলাদেশি লেখকদের জন্য আধুনিক প্রকাশনা।', 'Digitally signed books, chapter QR codes and a protected reader. Modern publishing for Bangladeshi authors.'),
    copyright: l('© ২০২৬ এ আর জিজি পাবলিকেশন। সর্বস্বত্ব সংরক্ষিত।', '© 2026 ARGG Publications. All rights reserved.'),
  },
  seo: {
    title: 'ARGG Publications',
    description: 'Digitally signed books from Bangladeshi authors. Read page by page, chapter QR codes, secure purchase.',
  },
};
export type SiteContent = typeof DEFAULT_CONTENT;

/** Deep-merge saved JSON over defaults so new fields always have a value. */
export function mergeContent(saved: unknown): SiteContent {
  const walk = (def: any, val: any): any => {
    if (val === undefined || val === null) return def;
    if (typeof def !== 'object' || def === null) return typeof val === typeof def ? val : def;
    const out: any = {};
    for (const k of Object.keys(def)) out[k] = walk(def[k], val?.[k]);
    return out;
  };
  return walk(DEFAULT_CONTENT, saved);
}

/** Field types for the admin form, inferred from the defaults. */
export type FieldKind = 'text' | 'textarea' | 'color' | 'bool' | 'lang' | 'langarea' | 'url';
export const GROUPS: { key: keyof SiteContent; title: string; help?: string; fields: Record<string, FieldKind> }[] = [
  { key: 'brand', title: 'Brand', fields: { name: 'lang', tagline: 'lang', logo_url: 'url' } },
  { key: 'theme', title: 'Theme colours', help: 'Applied to the whole public website.', fields: { ink: 'color', brand: 'color', gold: 'color', paper: 'color' } },
  { key: 'announcement', title: 'Top announcement bar', fields: { enabled: 'bool', text: 'lang', link: 'url' } },
  { key: 'hero', title: 'Home hero', fields: { badge: 'lang', title: 'langarea', subtitle: 'langarea', primary_cta: 'lang', secondary_cta: 'lang', image_url: 'url' } },
  { key: 'offer', title: 'Order page & offer', fields: { enabled: 'bool', intro: 'langarea', ebook_title: 'lang', ebook_text: 'langarea', print_title: 'lang' } },
  { key: 'sections', title: 'Home sections (show / hide)', fields: { featured: 'bool', trust: 'bool', catalog: 'bool', audience: 'bool', journey: 'bool', authors: 'bool' } },
  { key: 'contact', title: 'Contact', fields: { whatsapp: 'text', phone1: 'text', phone2: 'text', email: 'text', address: 'lang' } },
  { key: 'payment', title: 'Manual payment details', fields: { bank_name: 'text', bank_branch: 'text', bank_holder: 'text', bank_account: 'text', bkash: 'text', nagad: 'text' } },
  { key: 'social', title: 'Social links', fields: { facebook: 'url', youtube: 'url', x: 'url', linkedin: 'url' } },
  { key: 'footer', title: 'Footer', fields: { about: 'langarea', copyright: 'lang' } },
  { key: 'seo', title: 'SEO', fields: { title: 'text', description: 'textarea' } },
];

/** "#0B1220" -> "11 18 32" for Tailwind rgb(var(--x) / alpha). */
export function hexToRgb(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return '0 0 0';
  const n = parseInt(m[1], 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}

export function themeCss(c: SiteContent) {
  const t = c.theme;
  return `:root{--ink:${hexToRgb(t.ink)};--brand:${hexToRgb(t.brand)};--gold:${hexToRgb(t.gold)};--paper:${hexToRgb(t.paper)}}`;
}

export const telLabel = (p: string) => p.replace(/^\+?880/, '0').replace(/^(\d{5})(\d+)$/, '$1-$2');

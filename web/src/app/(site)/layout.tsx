import Link from 'next/link';
import { cookies } from 'next/headers';
import { getSessionUser as getUser } from '@/lib/session';
import { isStaff } from '@/lib/rbac';
import SupportWidget, { SupportLinks } from '@/components/SupportWidget';
import ThemeToggle from '@/components/ThemeToggle';
import LangToggle from '@/components/LangToggle';
import { SiteProvider } from '@/components/SiteProvider';
import { LANG_COOKIE, normalizeLang, t } from '@/lib/i18n';
import { getSiteContent } from '@/lib/site-content';
import { telLabel, themeCss } from '@/lib/site-schema';

// Support (footer links + floating chat widget) is on. Set SHOW_SUPPORT=false in .env.production to hide it.
const SHOW_SUPPORT = process.env.SHOW_SUPPORT !== 'false';

export async function generateMetadata() {
  const c = await getSiteContent();
  return { title: { default: c.seo.title, template: `%s | ${c.seo.title}` }, description: c.seo.description };
}

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [user, c] = await Promise.all([getUser().catch(() => null), getSiteContent()]);
  const lang = normalizeLang((await cookies()).get(LANG_COOKIE)?.value);
  const L = (o: { bn: string; en: string }) => o[lang] || o.bn;
  const nav: [string, string][] = [['/books', t(lang, 'books')], ['/authors', t(lang, 'authors')], ['/order', lang === 'bn' ? 'অর্ডার' : 'Order'], ['/library', t(lang, 'library')]];
  const social = Object.entries(c.social).filter(([, u]) => u);

  return (
    <SiteProvider value={c}>
      <style dangerouslySetInnerHTML={{ __html: themeCss(c) }} />
      <div className="site min-h-screen pb-20 md:pb-0" lang={lang}>
        {c.announcement.enabled && L(c.announcement.text) && (
          <Link href={c.announcement.link || '/order'} className="block bg-gold px-4 py-2 text-center text-xs font-medium tracking-wide text-ink hover:brightness-105 sm:text-sm">
            ✦ {L(c.announcement.text)} <span className="underline underline-offset-2">→</span>
          </Link>
        )}
        <header className="sticky top-0 z-30 border-b border-gold/20 bg-ink/95 text-white backdrop-blur">
          <nav className="mx-auto flex max-w-7xl items-center gap-6 px-4 py-4 sm:px-6">
            <Link href="/" className="flex items-center gap-3">
              {c.brand.logo_url
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={c.brand.logo_url} alt="" className="h-9 w-auto" />
                : <span className="flex h-9 w-9 items-center justify-center rounded-full border border-gold/60 font-serif text-lg text-gold">A</span>}
              <span className="leading-tight">
                <span className="block font-serif text-xl font-semibold tracking-wide">{L(c.brand.name)}</span>
                <span className="block text-[10px] uppercase tracking-luxe text-gold/80">{L(c.brand.tagline)}</span>
              </span>
            </Link>
            <div className="ml-auto flex items-center gap-1 text-sm">
              <span className="mr-3 hidden items-center gap-7 text-white/80 md:flex">
                {nav.map(([h, label]) => <Link key={h} href={h} className="transition hover:text-gold">{label}</Link>)}
                <Link href="/cart" className="transition hover:text-gold">{t(lang, 'cart')}</Link>
                {isStaff(user?.role) && <Link href="/admin" className="transition hover:text-gold">{t(lang, 'admin')}</Link>}
              </span>
              <span className="[&_button]:text-white"><LangToggle lang={lang} /></span>
              <ThemeToggle className="text-white" />
              <span className="ml-2 hidden md:inline-flex">
                {user
                  ? <Link href="/dashboard" className="rounded-full border border-gold/50 px-4 py-1.5 text-gold transition hover:bg-gold hover:text-ink">{t(lang, 'authorStudio')}</Link>
                  : <Link href="/login" className="rounded-full border border-gold/50 px-4 py-1.5 text-gold transition hover:bg-gold hover:text-ink">{t(lang, 'login')}</Link>}
              </span>
            </div>
          </nav>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">{children}</main>

        <footer className="mt-16 bg-ink text-white/70">
          <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-4">
            <div className="space-y-4 md:col-span-2">
              <div className="font-serif text-2xl font-semibold text-white">{L(c.brand.name)}</div>
              <div className="hairline" />
              <p className="max-w-md text-sm leading-relaxed">{L(c.footer.about)}</p>
              {social.length > 0 && (
                <div className="flex gap-3 pt-2">
                  {social.map(([k, u]) => <a key={k} href={u} target="_blank" rel="noopener" className="rounded-full border border-white/15 px-3 py-1 text-xs capitalize transition hover:border-gold hover:text-gold">{k}</a>)}
                </div>
              )}
            </div>
            <div className="space-y-3 text-sm">
              <div className="eyebrow">{lang === 'bn' ? 'পাঠকদের জন্য' : 'Readers'}</div>
              {nav.map(([h, label]) => <Link key={h} href={h} className="block transition hover:text-gold">{label}</Link>)}
            </div>
            <div className="space-y-3 text-sm">
              <div className="eyebrow">{lang === 'bn' ? 'যোগাযোগ' : 'Contact'}</div>
              {c.contact.whatsapp && <a href={`https://wa.me/${c.contact.whatsapp}`} target="_blank" rel="noopener" className="block hover:text-gold">WhatsApp · {telLabel(c.contact.whatsapp)}</a>}
              {[c.contact.phone1, c.contact.phone2].filter(Boolean).map((p) => <a key={p} href={`tel:${p}`} className="block hover:text-gold">{telLabel(p)}</a>)}
              {c.contact.email && <a href={`mailto:${c.contact.email}`} className="block hover:text-gold">{c.contact.email}</a>}
              <p>{L(c.contact.address)}</p>
            </div>
          </div>
          {SHOW_SUPPORT && (
            <div className="mx-auto max-w-7xl border-t border-white/10 px-4 py-6 sm:px-6 [&_a]:text-white/70">
              <p className="mb-3 text-sm font-semibold text-white">{t(lang, 'needHelp')}</p>
              <SupportLinks lang={lang} />
            </div>
          )}
          <div className="border-t border-white/10 py-5 text-center text-xs text-white/50">{L(c.footer.copyright)}</div>
        </footer>

        {/* mobile bottom nav */}
        <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-gold/20 bg-ink text-center text-xs text-white/80 md:hidden">
          {([['/', t(lang, 'home')], ['/books', t(lang, 'books')], ['/order', lang === 'bn' ? 'অর্ডার' : 'Order'], ['/library', t(lang, 'library')], [user ? '/dashboard' : '/login', user ? t(lang, 'studio') : t(lang, 'login')]] as const).map(([h, label]) => (
            <Link key={h} href={h} className="py-3 hover:text-gold">{label}</Link>
          ))}
        </nav>
        {SHOW_SUPPORT && <SupportWidget lang={lang} />}
      </div>
    </SiteProvider>
  );
}

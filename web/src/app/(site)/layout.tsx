import Link from 'next/link';
import { cookies } from 'next/headers';
import { getSessionUser as getUser } from '@/lib/session';
import { isStaff } from '@/lib/rbac';
import SupportWidget, { SupportLinks } from '@/components/SupportWidget';
import ThemeToggle from '@/components/ThemeToggle';
import LangToggle from '@/components/LangToggle';
import { LANG_COOKIE, normalizeLang, t } from '@/lib/i18n';

// Support (footer links + floating chat widget) is hidden for now. Set SHOW_SUPPORT=true in .env.production to show it again.
const SHOW_SUPPORT = process.env.SHOW_SUPPORT === 'true';

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser().catch(() => null);
  const lang = normalizeLang((await cookies()).get(LANG_COOKIE)?.value);
  return (
    <div className="pb-20 md:pb-0" lang={lang}>
      <header className="sticky top-0 z-30 border-b bg-white/90 backdrop-blur">
        <nav className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
          <Link href="/" className="font-serif text-lg font-bold text-brand">{t(lang, 'brand')}</Link>
          <div className="ml-auto flex items-center gap-5 text-sm">
            <span className="hidden items-center gap-5 md:flex">
              <Link href="/books">{t(lang, 'books')}</Link>
              <Link href="/authors">{t(lang, 'authors')}</Link>
              <Link href="/library">{t(lang, 'library')}</Link>
              <Link href="/cart">{t(lang, 'cart')}</Link>
              {isStaff(user?.role) && <Link href="/admin">{t(lang, 'admin')}</Link>}
            </span>
            <LangToggle lang={lang} />
            <ThemeToggle />
            <span className="hidden md:inline-flex">
              {user ? <Link href="/dashboard" className="btn">{t(lang, 'authorStudio')}</Link> : <Link href="/login" className="btn">{t(lang, 'login')}</Link>}
            </span>
          </div>
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
      {SHOW_SUPPORT && (
        <footer className="mx-auto max-w-6xl border-t px-4 py-6">
          <p className="mb-3 text-sm font-semibold">{t(lang, 'needHelp')}</p>
          <SupportLinks lang={lang} />
        </footer>
      )}
      {/* mobile-first bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t bg-white text-center text-xs md:hidden">
        {([['/', 'home'], ['/books', 'books'], ['/library', 'library'], ['/cart', 'cart'], [user ? '/dashboard' : '/login', user ? 'studio' : 'login']] as const).map(([h, k]) => (
          <Link key={h} href={h} className="py-3">{t(lang, k)}</Link>
        ))}
      </nav>
      {SHOW_SUPPORT && <SupportWidget lang={lang} />}
    </div>
  );
}

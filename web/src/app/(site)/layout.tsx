import Link from 'next/link';
import { getSessionUser as getUser } from '@/lib/session';
import { isStaff } from '@/lib/rbac';
import SupportWidget, { SupportLinks } from '@/components/SupportWidget';
import ThemeToggle from '@/components/ThemeToggle';

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser().catch(() => null);
  return (
    <div className="pb-20 md:pb-0">
      <header className="sticky top-0 z-30 border-b bg-white/90 backdrop-blur">
        <nav className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
          <Link href="/" className="font-serif text-lg font-bold text-brand">ARGG Publications</Link>
          <div className="ml-auto flex items-center gap-5 text-sm">
            <span className="hidden items-center gap-5 md:flex">
              <Link href="/books">Books</Link>
              <Link href="/authors">Authors</Link>
              <Link href="/library">Library</Link>
              <Link href="/cart">Cart</Link>
              {isStaff(user?.role) && <Link href="/admin">Admin</Link>}
            </span>
            <ThemeToggle />
            <span className="hidden md:inline-flex">
              {user ? <Link href="/dashboard" className="btn">Author Studio</Link> : <Link href="/login" className="btn">Login</Link>}
            </span>
          </div>
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
      <footer className="mx-auto max-w-6xl border-t px-4 py-6">
        <p className="mb-3 text-sm font-semibold">Need help? ARGG Support Center</p>
        <SupportLinks />
      </footer>
      {/* mobile-first bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t bg-white text-center text-xs md:hidden">
        {[['/', 'Home'], ['/books', 'Books'], ['/library', 'Library'], ['/cart', 'Cart'], [user ? '/dashboard' : '/login', user ? 'Studio' : 'Login']].map(([h, l]) => (
          <Link key={h} href={h} className="py-3">{l}</Link>
        ))}
      </nav>
      <SupportWidget />
    </div>
  );
}

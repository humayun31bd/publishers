import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import './globals.css';
import { getUser } from '@/lib/auth';
import SupportWidget from '@/components/SupportWidget';

export const metadata: Metadata = {
  title: { default: 'ARGG Publications', template: '%s | ARGG Publications' },
  description: 'Digitally signed books from Bangladeshi authors. Read page by page, chapter QR codes, secure purchase.',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#0f5132' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser().catch(() => null);
  return (
    <html lang="bn">
      <body className="min-h-screen pb-20 md:pb-0">
        <header className="sticky top-0 z-30 border-b bg-white/90 backdrop-blur">
          <nav className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
            <Link href="/" className="font-serif text-lg font-bold text-brand">ARGG Publications</Link>
            <div className="ml-auto hidden items-center gap-5 text-sm md:flex">
              <Link href="/books">Books</Link>
              <Link href="/authors">Authors</Link>
              <Link href="/library">Library</Link>
              <Link href="/cart">Cart</Link>
              {user?.role === 'admin' && <Link href="/admin">Admin</Link>}
              {user ? <Link href="/dashboard" className="btn">Author Studio</Link> : <Link href="/login" className="btn">Login</Link>}
            </div>
          </nav>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
        {/* mobile-first bottom nav */}
        <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t bg-white text-center text-xs md:hidden">
          {[['/', 'Home'], ['/books', 'Books'], ['/library', 'Library'], ['/cart', 'Cart'], [user ? '/dashboard' : '/login', user ? 'Studio' : 'Login']].map(([h, l]) => (
            <Link key={h} href={h} className="py-3">{l}</Link>
          ))}
        </nav>
        <SupportWidget />
      </body>
    </html>
  );
}

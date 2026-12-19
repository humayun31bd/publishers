import type { Metadata, Viewport } from 'next';
import './globals.css';
import { themeInitScript } from '@/components/ThemeToggle';

export const metadata: Metadata = {
  title: { default: 'ARGG Publications', template: '%s | ARGG Publications' },
  description: 'Digitally signed books from Bangladeshi authors. Read page by page, chapter QR codes, secure purchase.',
};
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [{ media: '(prefers-color-scheme: light)', color: '#0f5132' }, { media: '(prefers-color-scheme: dark)', color: '#0c0a09' }],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600;700&family=Hind+Siliguri:wght@400;500;600&family=Inter:wght@400;500;600&family=Noto+Serif+Bengali:wght@500;700&display=swap" />
      </head>
      <body className="min-h-screen">{children}</body>
    </html>
  );
}

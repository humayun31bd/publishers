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
      </head>
      <body className="min-h-screen">{children}</body>
    </html>
  );
}

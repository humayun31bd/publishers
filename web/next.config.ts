import type { NextConfig } from 'next';

const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(self), microphone=(self), display-capture=()' },
];

const config: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR || '.next',
  serverExternalPackages: ['mammoth', 'nodemailer', 'pg', 'unpdf'],
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      { source: '/api/reader/:path*', headers: [{ key: 'Cache-Control', value: 'no-store, private' }] },
    ];
  },
  images: { remotePatterns: [] },
  // Shared ARGG support center (AI chat, human handoff) proxied same-origin, so support.arggbd.com needs no changes.
  async rewrites() {
    const s = process.env.SUPPORT_UPSTREAM || 'https://support.arggbd.com';
    return [
      { source: '/support-widget.js', destination: `${s}/widget.js` },
      { source: '/api/v1/:path*', destination: `${s}/api/v1/:path*` },
    ];
  },
};

export default config;

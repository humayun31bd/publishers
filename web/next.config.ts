import type { NextConfig } from 'next';

const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(self), display-capture=()' },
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
};

export default config;

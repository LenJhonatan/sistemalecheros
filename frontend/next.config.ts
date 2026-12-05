import type { NextConfig } from 'next';

const API = process.env.API_URL || 'http://localhost:4000';

const config: NextConfig = {
  poweredByHeader: false,
  // El navegador solo habla con Next.js; /api se reenvía al backend NestJS (misma origen => cookies httpOnly SameSite=Strict)
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${API}/api/:path*` }];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), geolocation=(), microphone=(self)' },
        ],
      },
    ];
  },
};

export default config;

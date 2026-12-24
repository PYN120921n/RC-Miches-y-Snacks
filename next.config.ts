import type { NextConfig } from 'next';

const isDev = process.env.NODE_ENV !== 'production';

// Origen de Supabase (para imágenes, conexiones y Realtime) — se deriva de la variable de entorno.
let sbOrigin = 'https://*.supabase.co';
let sbWs = 'wss://*.supabase.co';
let img: { protocol: 'http' | 'https'; hostname: string; port?: string } = {
  protocol: 'https',
  hostname: '**.supabase.co',
};
try {
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
    const u = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL);
    sbOrigin = u.origin;
    sbWs = u.origin.replace(/^http/, 'ws');
    img = { protocol: u.protocol.replace(':', '') as 'http' | 'https', hostname: u.hostname, port: u.port || undefined };
  }
} catch {
  /* se usa el valor por defecto */
}

// CSP pragmática: scripts propios + los inline de Next.js. Ver docs/ESTANDARES.md para endurecerla con nonces.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https://tile.openstreetmap.org ${sbOrigin}`,
  "font-src 'self' data:",
  `connect-src 'self' ${sbOrigin} ${sbWs}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ['upgrade-insecure-requests']),
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(self), payment=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  ...(isDev ? [] : [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' }]),
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    remotePatterns: [{ ...img, pathname: '/storage/v1/object/public/**' }],
    dangerouslyAllowLocalIP: isDev,
    formats: ['image/avif', 'image/webp'],
  },
  experimental: { serverActions: { bodySizeLimit: '6mb' } },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default nextConfig;

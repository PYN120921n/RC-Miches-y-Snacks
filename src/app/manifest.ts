import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'RC Miches y Antojitos',
    short_name: 'RC Miches',
    description: 'Pide micheladas y antojitos en línea. Desarrollado por CR-Systems.',
    start_url: '/',
    display: 'standalone',
    background_color: '#fff6f9',
    theme_color: '#b83a63',
    lang: 'es-MX',
    icons: [
      { src: '/brand/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/brand/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/brand/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}

import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/nunito';
import '@fontsource/pacifico';
import './globals.css';
import { ConfirmHost } from '@/components/ui/confirm';
import { InputGuards } from '@/components/ui/input-guards';
import { getSettings } from '@/lib/data';
import { ToastProvider } from '@/components/ui/toast';
import { SITE_URL } from '@/lib/env';

export async function generateMetadata(): Promise<Metadata> {
  const { business: b } = await getSettings();
  const title = `${b.name} | Micheladas y snacks en ${b.city.split(',')[0]}`;
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: title, template: `%s | ${b.name}` },
    description: b.description,
    applicationName: b.name,
    authors: [{ name: 'CR-Systems' }],
    creator: 'CR-Systems',
    alternates: { canonical: './' },
    openGraph: { type: 'website', locale: 'es_MX', siteName: b.name, title, description: b.description, images: [{ url: '/brand/og.jpg', width: 1200, height: 630, alt: title }] },
    robots: { index: true, follow: true },
  };
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#b83a63',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-MX" data-theme="auto">
      <body className="min-h-dvh">
        <a
          href="#contenido"
          className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[200] focus:rounded-full focus:bg-rc-900 focus:px-5 focus:py-3 focus:font-bold focus:text-white"
        >
          Saltar al contenido
        </a>
        <ToastProvider>{children}</ToastProvider>
        <InputGuards />
        <ConfirmHost />
      </body>
    </html>
  );
}

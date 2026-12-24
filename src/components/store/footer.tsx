import Link from 'next/link';
import { MessageCircle } from 'lucide-react';
import { getSettings } from '@/lib/data';
import { formatPhone } from '@/lib/utils';
import { waLink } from '@/lib/whatsapp';

export async function Footer() {
  const { business } = await getSettings();
  const year = new Date().getFullYear();
  return (
    <footer className="mt-16 border-t border-rc-200 bg-rc-100 pb-28 pt-10 text-rc-900 md:pb-10">
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 md:grid-cols-3">
        <div className="grid content-start gap-2">
          <p className="font-script text-2xl text-rc-700">{business.name}</p>
          <p className="text-ink-soft">{business.tagline}</p>
          <p className="text-ink-soft">
            {business.address}
            <br />
            {business.city}
          </p>
        </div>
        <div className="grid content-start gap-2">
          <p className="font-extrabold">Contacto</p>
          <a href={waLink(business.phone)} className="inline-flex min-h-11 items-center gap-2 font-bold text-rc-700 underline-offset-4 hover:underline" target="_blank" rel="noopener noreferrer">
            <MessageCircle className="size-5" aria-hidden />
            WhatsApp {formatPhone(business.phone)}
          </a>
          {business.email && (
            <a href={`mailto:${business.email}`} className="min-h-11 py-2 font-bold text-rc-700 underline-offset-4 hover:underline">
              {business.email}
            </a>
          )}
          <div className="flex flex-wrap gap-x-4">
            {business.instagram && (
              <a href={business.instagram} target="_blank" rel="noopener noreferrer" className="min-h-11 py-2 font-bold text-rc-700 underline-offset-4 hover:underline">
                Instagram
              </a>
            )}
            {business.facebook && (
              <a href={business.facebook} target="_blank" rel="noopener noreferrer" className="min-h-11 py-2 font-bold text-rc-700 underline-offset-4 hover:underline">
                Facebook
              </a>
            )}
            {business.tiktok && (
              <a href={business.tiktok} target="_blank" rel="noopener noreferrer" className="min-h-11 py-2 font-bold text-rc-700 underline-offset-4 hover:underline">
                TikTok
              </a>
            )}
          </div>
        </div>
        <div className="grid content-start gap-1">
          <p className="font-extrabold">Información</p>
          <Link href="/menu" className="min-h-11 py-2 font-bold text-rc-700 underline-offset-4 hover:underline">Menú</Link>
          <Link href="/privacidad" className="min-h-11 py-2 font-bold text-rc-700 underline-offset-4 hover:underline">Aviso de privacidad</Link>
          <Link href="/terminos" className="min-h-11 py-2 font-bold text-rc-700 underline-offset-4 hover:underline">Términos y condiciones</Link>
        </div>
      </div>
      <p className="mx-auto mt-8 w-full max-w-6xl px-4 text-sm text-ink-soft">
        © {year} {business.name}. Sitio desarrollado por <strong className="text-rc-800">CR-Systems</strong>.
      </p>
    <div className="pb-24 md:pb-4" />
    </footer>
  );
}

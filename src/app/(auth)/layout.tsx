import Image from 'next/image';
import Link from 'next/link';
import { getSettings } from '@/lib/data';

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const { business } = await getSettings();
  return (
    <main id="contenido" className="grid min-h-dvh place-items-center bg-rc-100 px-4 py-10">
      <div className="w-full max-w-md">
        <Link href="/" className="mb-6 flex items-center justify-center gap-3" aria-label={`${business.name}, ir al inicio`}>
          <Image src="/brand/logo.webp" alt="" width={144} height={144} priority className="size-36 rounded-full" />
        </Link>
        <div className="rounded-3xl border border-rc-200 bg-white p-6 sm:p-8">{children}</div>
        <p className="mt-6 text-center text-sm text-ink-soft">
          Sitio desarrollado por <strong className="text-rc-800">CR-Systems</strong>
        </p>
      </div>
    </main>
  );
}

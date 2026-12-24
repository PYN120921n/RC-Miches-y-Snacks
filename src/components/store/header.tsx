import Image from 'next/image';
import Link from 'next/link';
import { LogIn, User } from 'lucide-react';
import { getProfile } from '@/lib/auth';
import { getSettings } from '@/lib/data';
import { NavLink } from './nav-link';
import { CartButton } from './cart-button';

export async function Header() {
  const [settings, profile] = await Promise.all([getSettings(), getProfile()]);
  const { business, appearance, loyalty } = settings;
  const isStaff = profile?.role === 'staff' || profile?.role === 'admin';

  return (
    <header className="sticky top-0 z-30 border-b border-rc-200 bg-rc-50">
      {appearance.announcement_enabled && appearance.announcement_text && (
        <p className="bg-rc-900 px-4 py-2 text-center text-sm font-bold text-white">{appearance.announcement_text}</p>
      )}
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-3 px-4">
        <Link href="/" className="flex min-w-0 items-center gap-3" aria-label={`${business.name}, ir al inicio`}>
          <Image src="/brand/logo.webp" alt="" width={52} height={52} priority className="size-13 shrink-0 rounded-full" />
          <span className="truncate font-script text-lg leading-none text-rc-700 sm:text-2xl">{business.name}</span>
        </Link>

        <nav aria-label="Principal" className="ml-6 hidden items-center gap-1 md:flex">
          <NavLink href="/menu">Menú</NavLink>
          {loyalty.enabled && <NavLink href="/recompensas">Puntos y premios</NavLink>}
          {isStaff && <NavLink href="/admin">Panel</NavLink>}
        </nav>

        <div className="ml-auto flex items-center gap-1">
          <Link
            href={profile ? '/cuenta' : '/login'}
            className="hidden min-h-11 items-center gap-2 rounded-full px-4 text-base font-bold text-rc-800 hover:bg-rc-100 md:flex"
          >
            {profile ? <User className="size-5" aria-hidden /> : <LogIn className="size-5" aria-hidden />}
            {profile ? (profile.full_name.split(' ')[0] || 'Mi cuenta') : 'Entrar'}
          </Link>
          <CartButton />
        </div>
      </div>
    </header>
  );
}

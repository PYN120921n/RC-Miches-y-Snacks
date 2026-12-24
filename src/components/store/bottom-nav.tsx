'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Gift, House, ShoppingBag, User, Utensils } from 'lucide-react';
import { cartCount, setCartOpen, useCart } from '@/lib/cart';
import { cn } from '@/lib/utils';

const items = [
  { href: '/', label: 'Inicio', icon: House },
  { href: '/menu', label: 'Menú', icon: Utensils },
  { href: '/recompensas', label: 'Puntos', icon: Gift },
  { href: '/cuenta', label: 'Cuenta', icon: User },
];

/** Navegación inferior para móvil: acciones principales al alcance del pulgar. */
export function BottomNav() {
  const path = usePathname();
  const count = cartCount(useCart());
  const itemClass = 'flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-bold';
  return (
    <nav
      aria-label="Navegación móvil"
      className="fixed inset-x-0 bottom-0 z-40 flex border-t border-rc-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {items.map(({ href, label, icon: Icon }) => {
        const active = href === '/' ? path === '/' : path === href || path.startsWith(`${href}/`);
        return (
          <Link key={href} href={href} aria-current={active ? 'page' : undefined} className={cn(itemClass, active ? 'text-rc-600' : 'text-ink-soft')}>
            <Icon className="size-6" aria-hidden />
            {label}
          </Link>
        );
      })}
      <button type="button" onClick={() => setCartOpen(true)} className={cn(itemClass, 'relative text-ink-soft')}>
        <span className="relative">
          <ShoppingBag className="size-6" aria-hidden />
          {count > 0 && (
            <span className="absolute -right-2.5 -top-1.5 grid min-w-5 place-items-center rounded-full bg-rc-600 px-1 text-[0.7rem] font-extrabold text-white">
              {count}
            </span>
          )}
        </span>
        Carrito
        <span className="sr-only">{count} productos</span>
      </button>
    </nav>
  );
}

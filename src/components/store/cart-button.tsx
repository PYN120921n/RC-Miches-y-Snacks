'use client';

import { ShoppingBag } from 'lucide-react';
import { cartCount, setCartOpen, useCart } from '@/lib/cart';

export function CartButton() {
  const count = cartCount(useCart());
  return (
    <button
      type="button"
      onClick={() => setCartOpen(true)}
      aria-label={count > 0 ? `Abrir carrito, ${count} ${count === 1 ? 'producto' : 'productos'}` : 'Abrir carrito, vacío'}
      className="relative grid size-11 place-items-center rounded-full text-rc-800 hover:bg-rc-100"
    >
      <ShoppingBag className="size-6" aria-hidden />
      {count > 0 && (
        <span className="absolute -right-0.5 -top-0.5 grid min-w-5 place-items-center rounded-full bg-rc-600 px-1 text-xs font-extrabold text-white">
          {count}
        </span>
      )}
    </button>
  );
}

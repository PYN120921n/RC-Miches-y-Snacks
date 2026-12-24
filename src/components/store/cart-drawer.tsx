'use client';

import { Minus, Plus, Trash2 } from 'lucide-react';
import { Modal } from '@/components/ui/modal';
import { ButtonLink } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { cartActions, cartSubtotal, setCartOpen, useCart, useCartOpen } from '@/lib/cart';
import { formatMXN } from '@/lib/utils';

export function CartDrawer() {
  const open = useCartOpen();
  const items = useCart();
  const close = () => setCartOpen(false);
  const subtotal = cartSubtotal(items);

  return (
    <Modal
      open={open}
      onClose={close}
      title="Tu carrito"
      variant="drawer"
      footer={
        items.length > 0 ? (
          <div className="grid gap-3">
            <div className="flex items-baseline justify-between text-lg font-extrabold text-rc-900">
              <span>Subtotal</span>
              <span>{formatMXN(subtotal)}</span>
            </div>
            <p className="text-sm text-ink-soft">El envío y tus puntos se calculan al finalizar el pedido.</p>
            <ButtonLink href="/checkout" size="lg" onClick={close}>
              Finalizar pedido
            </ButtonLink>
          </div>
        ) : undefined
      }
    >
      {items.length === 0 ? (
        <EmptyState title="Tu carrito está vacío">
          <p>Agrega tus antojos desde el menú.</p>
          <ButtonLink href="/menu" variant="soft" className="mt-4" onClick={close}>
            Ver el menú
          </ButtonLink>
        </EmptyState>
      ) : (
        <ul className="grid gap-5">
          {items.map((i) => (
            <li key={i.key} className="grid gap-2 border-b border-rc-100 pb-5 last:border-0">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-extrabold text-rc-900">{i.name}</p>
                  {i.optionLabels.length > 0 && <p className="text-sm text-ink-soft">{i.optionLabels.join(', ')}</p>}
                  {i.notes && <p className="text-sm italic text-ink-soft">“{i.notes}”</p>}
                  {i.redeem && <Badge tone="rose" className="mt-1">Canje · {(i.pointsCost ?? 0) * i.quantity} pts</Badge>}
                </div>
                <p className="shrink-0 font-extrabold text-rc-900">{formatMXN(i.unitPrice * i.quantity)}</p>
              </div>
              <div className="flex items-center justify-between">
                <div className="inline-flex items-center rounded-full border border-rc-200">
                  <button type="button" aria-label={`Quitar uno de ${i.name}`} onClick={() => cartActions.setQty(i.key, i.quantity - 1)} className="grid size-11 place-items-center rounded-full text-rc-800 hover:bg-rc-100">
                    <Minus className="size-4" aria-hidden />
                  </button>
                  <span className="min-w-8 text-center font-extrabold" aria-live="polite">
                    {i.quantity}
                  </span>
                  <button type="button" aria-label={`Agregar uno de ${i.name}`} onClick={() => cartActions.setQty(i.key, i.quantity + 1)} className="grid size-11 place-items-center rounded-full text-rc-800 hover:bg-rc-100">
                    <Plus className="size-4" aria-hidden />
                  </button>
                </div>
                <button type="button" onClick={() => cartActions.remove(i.key)} className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-bold text-red-800 hover:bg-red-50">
                  <Trash2 className="size-4" aria-hidden />
                  Quitar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

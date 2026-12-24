'use client';

import { useMemo, useState } from 'react';
import { Wine } from 'lucide-react';
import { Button, ButtonLink } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ProductVisual } from '@/components/ui/product-visual';
import { useToast } from '@/components/ui/toast';
import { cartActions, useCart, type CartItem } from '@/lib/cart';
import type { Category, MenuProduct } from '@/lib/types';
import { formatMXN } from '@/lib/utils';
import { ProductDialog } from './product-dialog';

interface Props {
  products: MenuProduct[];
  categories: Category[];
  canRedeem?: boolean;
  pointsBalance?: number;
  /** "rewards": la cuadrícula muestra puntos y el botón canjea. */
  mode?: 'menu' | 'rewards';
}

export function ProductGrid({ products, categories, canRedeem, pointsBalance, mode = 'menu' }: Props) {
  const [selected, setSelected] = useState<MenuProduct | null>(null);
  const { toast } = useToast();
  const rewards = mode === 'rewards';
  const free = Math.max(0, (pointsBalance ?? 0) - useCart().reduce((n, i) => n + (i.redeem ? (i.pointsCost ?? 0) * i.quantity : 0), 0));
  const cats = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const categoryOf = (p: MenuProduct) => (p.category_id ? cats.get(p.category_id) : undefined);

  function add(item: Omit<CartItem, 'key'>) {
    cartActions.add(item);
    toast(item.redeem ? `${item.name} se agregó con canje de puntos` : `${item.name} se agregó a tu carrito`, 'success');
  }

  function quickAdd(p: MenuProduct) {
    if (p.groups.length > 0) {
      setSelected(p);
      return;
    }
    const redeem = rewards && !!canRedeem && p.reward_points != null;
    add({
      productId: p.id,
      name: p.name,
      emoji: categoryOf(p)?.emoji ?? null,
      image: p.image_path,
      unitPrice: redeem ? 0 : p.price,
      quantity: 1,
      optionIds: [],
      optionLabels: [],
      redeem: redeem || undefined,
      pointsCost: redeem ? (p.reward_points ?? 0) : undefined,
      containsAlcohol: p.contains_alcohol || undefined,
    });
  }

  return (
    <>
      <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
        {products.map((p) => {
          const c = categoryOf(p);
          const short = rewards && canRedeem ? Math.max(0, (p.reward_points ?? 0) - free) : 0;
          const label = !p.available ? 'Agotado' : short ? `Faltan ${short}` : p.groups.length > 0 ? 'Elegir' : rewards ? 'Canjear' : 'Agregar';
          return (
            <li key={p.id}>
              <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-rc-200 bg-white">
                <button type="button" onClick={() => setSelected(p)} aria-label={`Ver detalles de ${p.name}`} className="relative block text-left">
                  <ProductVisual name={p.name} image={p.image_path} emoji={c?.emoji} color={c?.color} className="aspect-[4/3]" />
                  <span className="absolute left-2 top-2 flex flex-wrap gap-1">
                    {p.badge && <Badge tone="rose">{p.badge}</Badge>}
                    {!p.available && <Badge tone="gray">Agotado</Badge>}
                    {p.contains_alcohol && (
                      <Badge tone="amber">
                        <Wine className="size-3" aria-hidden />
                        +18
                      </Badge>
                    )}
                  </span>
                </button>
                <div className="flex flex-1 flex-col gap-1 p-3 sm:p-4">
                  <h3 className="text-base font-extrabold leading-tight sm:text-lg">
                    <button type="button" onClick={() => setSelected(p)} className="text-left hover:underline">
                      {p.name}
                    </button>
                  </h3>
                  {p.description && <p className="line-clamp-2 text-sm text-ink-soft">{p.description}</p>}
                  <div className="mt-auto flex items-end justify-between gap-2 pt-3">
                    <div>
                      {rewards ? (
                        <p className="text-lg font-extrabold text-gold-700">{p.reward_points} pts</p>
                      ) : (
                        <>
                          <p className="text-lg font-extrabold text-rc-900">
                            {p.groups.length > 0 && <span className="text-sm font-bold text-ink-soft">Desde </span>}
                            {formatMXN(p.price)}
                          </p>
                          {p.reward_points != null && <p className="text-xs font-extrabold text-gold-700">o {p.reward_points} pts</p>}
                        </>
                      )}
                    </div>
                    {rewards && !canRedeem ? (
                      <ButtonLink href="/login?next=/recompensas" size="sm" variant="soft">
                        Entrar
                      </ButtonLink>
                    ) : (
                      <Button size="sm" disabled={!p.available || short > 0} onClick={() => quickAdd(p)} aria-label={`${label} ${p.name}`}>
                        {label}
                      </Button>
                    )}
                  </div>
                </div>
              </article>
            </li>
          );
        })}
      </ul>
      <ProductDialog
        product={selected}
        category={selected ? categoryOf(selected) : null}
        onClose={() => setSelected(null)}
        onAdd={add}
        canRedeem={canRedeem}
        pointsBalance={free}
        defaultRedeem={rewards}
        addLabel={rewards ? 'Canjear' : 'Agregar'}
      />
    </>
  );
}

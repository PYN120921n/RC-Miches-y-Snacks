'use client';

import { useState } from 'react';
import { Minus, Plus, Wine } from 'lucide-react';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Toggle } from '@/components/ui/form';
import { ProductVisual } from '@/components/ui/product-visual';
import type { CartItem } from '@/lib/cart';
import type { Category, MenuGroup, MenuProduct } from '@/lib/types';
import { cn, formatMXN } from '@/lib/utils';

export interface ProductDialogProps {
  product: MenuProduct | null;
  category?: Pick<Category, 'emoji' | 'color'> | null;
  onClose: () => void;
  onAdd: (item: Omit<CartItem, 'key'>) => void;
  canRedeem?: boolean;
  pointsBalance?: number;
  addLabel?: string;
  defaultRedeem?: boolean;
}

export function ProductDialog(props: ProductDialogProps) {
  const { product, onClose } = props;
  return (
    <Modal open={!!product} onClose={onClose} title={product?.name ?? 'Producto'}>
      {product && <ProductForm key={product.id} {...props} product={product} />}
    </Modal>
  );
}

function groupHint(g: MenuGroup): string {
  if (g.min_select === 0) return g.max_select === 1 ? 'Opcional' : `Opcional, hasta ${g.max_select}`;
  if (g.min_select === g.max_select) return g.max_select === 1 ? 'Elige 1' : `Elige ${g.max_select}`;
  return `Elige de ${g.min_select} a ${g.max_select}`;
}

function ProductForm({
  product,
  category,
  onClose,
  onAdd,
  canRedeem,
  pointsBalance = 0,
  addLabel = 'Agregar',
  defaultRedeem = false,
}: ProductDialogProps & { product: MenuProduct }) {
  const [selected, setSelected] = useState<Record<string, string[]>>(() =>
    Object.fromEntries(
      product.groups.map((g) => [g.id, g.options.filter((o) => o.is_default).map((o) => o.id).slice(0, g.max_select)]),
    ),
  );
  const [qty, setQty] = useState(1);
  const [notes, setNotes] = useState('');
  const [redeem, setRedeem] = useState(defaultRedeem && !!canRedeem);

  const picked = product.groups.flatMap((g) => g.options.filter((o) => selected[g.id]?.includes(o.id)));
  const extras = picked.reduce((sum, o) => sum + o.price_delta, 0);
  const unit = redeem ? extras : product.price + extras;
  const missing = product.groups.filter((g) => (selected[g.id]?.length ?? 0) < g.min_select);
  const pointsNeeded = (product.reward_points ?? 0) * qty;
  const notEnoughPoints = redeem && pointsNeeded > pointsBalance;
  const canAdd = product.available && missing.length === 0 && !notEnoughPoints;

  function toggle(g: MenuGroup, optionId: string) {
    setSelected((prev) => {
      const cur = prev[g.id] ?? [];
      if (g.max_select === 1) {
        if (g.min_select >= 1) return { ...prev, [g.id]: [optionId] };
        return { ...prev, [g.id]: cur.includes(optionId) ? [] : [optionId] };
      }
      if (cur.includes(optionId)) return { ...prev, [g.id]: cur.filter((x) => x !== optionId) };
      if (cur.length >= g.max_select) return prev;
      return { ...prev, [g.id]: [...cur, optionId] };
    });
  }

  function submit() {
    onAdd({
      productId: product.id,
      name: product.name,
      emoji: category?.emoji ?? null,
      image: product.image_path,
      unitPrice: unit,
      quantity: qty,
      optionIds: picked.map((o) => o.id),
      optionLabels: picked.map((o) => o.name),
      notes: notes.trim() || undefined,
      redeem: redeem || undefined,
      pointsCost: redeem ? (product.reward_points ?? 0) : undefined,
      containsAlcohol: product.contains_alcohol || undefined,
    });
    onClose();
  }

  return (
    <div className="grid gap-5">
      <ProductVisual name={product.name} image={product.image_path} emoji={category?.emoji} color={category?.color} className="aspect-[16/9] rounded-2xl" sizes="(min-width: 640px) 36rem, 100vw" />
      {product.description && <p className="text-ink-soft">{product.description}</p>}
      {product.contains_alcohol && (
        <p className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">
          <Wine className="mt-0.5 size-4 shrink-0" aria-hidden />
          Contiene alcohol. Venta solo a mayores de 18 años; te lo confirmaremos al finalizar el pedido.
        </p>
      )}

      {product.groups.map((g) => {
        const single = g.max_select === 1 && g.min_select >= 1;
        const count = selected[g.id]?.length ?? 0;
        return (
          <fieldset key={g.id} className="grid gap-2">
            <legend className="mb-1 flex w-full flex-wrap items-baseline justify-between gap-2">
              <span className="text-lg font-extrabold text-rc-900">{g.name}</span>
              <span className={cn('text-sm font-bold', count < g.min_select ? 'text-rc-600' : 'text-ink-soft')}>{groupHint(g)}</span>
            </legend>
            {g.description && <p className="-mt-1 text-sm text-ink-soft">{g.description}</p>}
            {g.options.map((o) => {
              const checked = selected[g.id]?.includes(o.id) ?? false;
              const disabled = !checked && g.max_select > 1 && count >= g.max_select;
              return (
                <label
                  key={o.id}
                  className={cn(
                    'flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border px-4 py-2.5',
                    checked ? 'border-rc-600 bg-rc-50' : 'border-rc-200 bg-white hover:border-rc-300',
                    disabled && 'cursor-not-allowed opacity-50',
                  )}
                >
                  <input
                    type={single ? 'radio' : 'checkbox'}
                    name={`g-${g.id}`}
                    checked={checked}
                    disabled={disabled}
                    onChange={() => toggle(g, o.id)}
                    className="size-5 shrink-0 accent-rc-600"
                  />
                  <span className="flex-1 font-bold">{o.name}</span>
                  {o.price_delta !== 0 && (
                    <span className="text-sm font-bold text-ink-soft">
                      {o.price_delta > 0 ? '+' : '−'}
                      {formatMXN(Math.abs(o.price_delta))}
                    </span>
                  )}
                </label>
              );
            })}
          </fieldset>
        );
      })}

      {canRedeem && product.reward_points != null && (
        <div className="rounded-2xl border border-gold-300 bg-gold-100 p-4">
          <Toggle
            checked={redeem}
            onChange={(e) => setRedeem(e.target.checked)}
            label={`Canjear con ${product.reward_points} puntos`}
            description={`Tienes ${pointsBalance} puntos. Los extras con costo se pagan aparte.`}
          />
          {notEnoughPoints && <p className="mt-2 text-sm font-bold text-red-800">Te faltan {pointsNeeded - pointsBalance} puntos para este canje.</p>}
        </div>
      )}

      <label className="grid gap-1.5">
        <span className="text-sm font-bold text-rc-900">Indicaciones para este producto (opcional)</span>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={200}
          rows={2}
          placeholder="Ej. poco picante, sin pepino…"
          className="block w-full resize-y rounded-xl border border-rc-200 bg-white px-3.5 py-2 text-base placeholder:text-ink-soft/60"
        />
      </label>

      <div className="sticky -bottom-4 -mx-5 -mb-4 mt-2 grid gap-3 border-t border-rc-100 bg-rc-50 px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {missing.length > 0 && (
          <p role="status" className="text-sm font-bold text-rc-700">
            Falta elegir: {missing.map((g) => g.name).join(', ')}.
          </p>
        )}
        <div className="flex items-center gap-3">
          <div className="inline-flex items-center rounded-full border border-rc-200 bg-white">
            <button type="button" aria-label="Menos" onClick={() => setQty((q) => Math.max(1, q - 1))} className="grid size-11 place-items-center rounded-full text-rc-800 hover:bg-rc-100">
              <Minus className="size-4" aria-hidden />
            </button>
            <span className="min-w-8 text-center text-lg font-extrabold" aria-live="polite">
              {qty}
            </span>
            <button type="button" aria-label="Más" onClick={() => setQty((q) => Math.min(20, q + 1))} className="grid size-11 place-items-center rounded-full text-rc-800 hover:bg-rc-100">
              <Plus className="size-4" aria-hidden />
            </button>
          </div>
          <Button size="lg" className="flex-1" disabled={!canAdd} onClick={submit}>
            {product.available ? `${addLabel} ${formatMXN(unit * qty)}` : 'Agotado'}
          </Button>
        </div>
      </div>
    </div>
  );
}

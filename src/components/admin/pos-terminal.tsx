'use client';

import { confirmar } from '@/components/ui/confirm';
import { QuickCash } from '@/components/ui/quick-cash';
import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { Banknote, CreditCard, Landmark, Minus, Plus, Printer, Search, Trash2, UserRound } from 'lucide-react';
import { createPosOrder, lookupCustomerByPhone, quotePosOrder } from '@/actions/admin-orders';
import { ProductDialog } from '@/components/store/product-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { controlClass } from '@/components/ui/form';
import { Modal } from '@/components/ui/modal';
import { ProductVisual } from '@/components/ui/product-visual';
import { useToast } from '@/components/ui/toast';
import { lineKey, type CartItem } from '@/lib/cart';
import type { Category, MenuProduct, PosCustomer, Quote } from '@/lib/types';
import { cn, formatMXN, normalizeText } from '@/lib/utils';

type Pay = 'cash' | 'transfer' | 'card';
type QuoteState = { key: string; res: { ok: true; quote: Quote } | { ok: false; error: string } } | null;
interface Done {
  id: string;
  code: string;
  total: number;
  change: number | null;
}

export function PosTerminal({ categories, products, loyaltyEnabled }: { categories: Category[]; products: MenuProduct[]; loyaltyEnabled: boolean }) {
  const { toast } = useToast();
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState('all');
  const [lines, setLines] = useState<CartItem[]>([]);
  const [selected, setSelected] = useState<MenuProduct | null>(null);
  const [phone, setPhone] = useState('');
  const [customer, setCustomer] = useState<PosCustomer | null>(null);
  const [payment, setPayment] = useState<Pay>('cash');
  const [cash, setCash] = useState('');
  const [discount, setDiscount] = useState('');
  const [notes, setNotes] = useState('');
  const [quote, setQuote] = useState<QuoteState>(null);
  const [done, setDone] = useState<Done | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const visible = useMemo(() => {
    const q = normalizeText(query.trim());
    return products.filter((p) => (cat === 'all' || p.category_id === cat) && (!q || normalizeText(p.name).includes(q)));
  }, [products, cat, query]);

  const discountValue = Math.max(0, Number(discount.replace(',', '.')) || 0);
  const items = lines.map((l) => ({ productId: l.productId, quantity: l.quantity, optionIds: l.optionIds, notes: l.notes, redeem: l.redeem }));
  const quoteKey = JSON.stringify({ items, c: customer?.id ?? null, p: payment, d: discountValue });

  useEffect(() => {
    if (lines.length === 0) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const res = await quotePosOrder({ customerId: customer?.id ?? null, paymentMethod: payment, cashTendered: null, discount: discountValue, notes: '', items });
      if (!cancelled) setQuote({ key: quoteKey, res });
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quoteKey]);

  const current = quote?.key === quoteKey ? quote.res : null;
  const q = current && current.ok ? current.quote : null;
  const estimate = lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
  const total = q ? q.total : Math.max(0, estimate - discountValue);
  const issues = q?.issues ?? (current && !current.ok ? [current.error] : []);
  const tendered = Number(cash.replace(',', '.'));
  const change = payment === 'cash' && cash.trim() !== '' && Number.isFinite(tendered) ? tendered - total : null;
  const restored = useRef(false);
  useEffect(() => {
    try {
      if (!restored.current) {
        restored.current = true;
        const saved = localStorage.getItem('rc-venta');
        const parsed: unknown = saved ? JSON.parse(saved) : null;
        if (Array.isArray(parsed)) queueMicrotask(() => setLines(parsed));
        return;
      }
      localStorage.setItem('rc-venta', JSON.stringify(lines));
    } catch {
      /* sin almacenamiento disponible */
    }
  }, [lines]);
  const canCharge = lines.length > 0 && !!q && issues.length === 0 && !pending && (payment !== 'cash' || cash.trim() === '' || (change !== null && change >= 0));

  function addLine(item: Omit<CartItem, 'key'>) {
    const key = lineKey(item);
    setLines((prev) => {
      const i = prev.findIndex((l) => l.key === key);
      return i >= 0 ? prev.map((l, n) => (n === i ? { ...l, quantity: Math.min(l.quantity + item.quantity, 50) } : l)) : [...prev, { ...item, key }];
    });
  }
  const setQty = (key: string, qty: number) =>
    setLines((prev) => (qty <= 0 ? prev.filter((l) => l.key !== key) : prev.map((l) => (l.key === key ? { ...l, quantity: Math.min(qty, 50) } : l))));

  function tap(p: MenuProduct) {
    if (!p.available) return;
    if (p.groups.length > 0) {
      setSelected(p);
      return;
    }
    addLine({ productId: p.id, name: p.name, emoji: p.category_id ? catMap.get(p.category_id)?.emoji : null, image: p.image_path, unitPrice: p.price, quantity: 1, optionIds: [], optionLabels: [] });
  }

  function findCustomer() {
    startTransition(async () => {
      const c = await lookupCustomerByPhone(phone);
      if (c) setCustomer(c);
      else toast('No encontramos una cuenta con ese teléfono.', 'error');
    });
  }
  function removeCustomer() {
    setCustomer(null);
    setPhone('');
    if (lines.some((l) => l.redeem)) {
      setLines((prev) => prev.filter((l) => !l.redeem));
      toast('Se quitaron los canjes porque ya no hay cliente.', 'info');
    }
  }

  async function charge() {
    // Solo se pregunta en transferencia: es donde el dinero puede no haber llegado.
    if (payment === 'transfer' && !(await confirmar({ title: '¿Ya viste el depósito?', detail: `Deben aparecer ${formatMXN(total)} en tu cuenta.`, ok: 'Sí, cobrar' }))) return;
    setError(null);
    startTransition(async () => {
      const res = await createPosOrder({
        customerId: customer?.id ?? null,
        paymentMethod: payment,
        cashTendered: payment === 'cash' && cash.trim() !== '' ? tendered : null,
        discount: discountValue,
        notes,
        items,
      });
      if (res.ok) {
        setDone({ id: res.id, code: res.code, total: res.total, change: res.change });
        setLines([]);
        setCash('');
        setDiscount('');
        setNotes('');
        setQuote(null);
        setCustomer(null);
        setPhone('');
      } else {
        setError(res.error);
      }
    });
  }

  const payOptions: { key: Pay; label: string; icon: typeof Banknote }[] = [
    { key: 'cash', label: 'Efectivo', icon: Banknote },
    { key: 'transfer', label: 'Transferencia', icon: Landmark },
    { key: 'card', label: 'Tarjeta', icon: CreditCard },
  ];

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[1fr_26rem]">
      <section aria-label="Productos" className="grid gap-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-ink-soft" aria-hidden />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar producto" aria-label="Buscar producto" className={cn(controlClass, 'pl-11')} />
        </div>
        <div className="scrollbar-none -mx-1 flex gap-2 overflow-x-auto px-1">
          {[{ id: 'all', name: 'Todo', emoji: '✨' }, ...categories].map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCat(c.id)}
              aria-pressed={cat === c.id}
              className={cn('inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-extrabold', cat === c.id ? 'border-rc-600 bg-rc-600 text-white' : 'border-rc-200 bg-white text-rc-800 hover:bg-rc-100')}
            >
              <span aria-hidden>{c.emoji}</span>
              {c.name}
            </button>
          ))}
        </div>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-4">
          {visible.map((p) => {
            const c = p.category_id ? catMap.get(p.category_id) : undefined;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  disabled={!p.available}
                  onClick={() => tap(p)}
                  className="flex h-full w-full flex-col overflow-hidden rounded-2xl border border-rc-200 bg-white text-left hover:border-rc-400 disabled:opacity-50"
                >
                  <ProductVisual name={p.name} image={p.image_path} emoji={c?.emoji} color={c?.color} className="aspect-[5/3]" sizes="200px" />
                  <span className="grid gap-0.5 p-3">
                    <span className="font-extrabold leading-tight">{p.name}</span>
                    <span className="font-extrabold text-rc-700">
                      {p.groups.length > 0 && <span className="text-sm font-bold text-ink-soft">Desde </span>}
                      {formatMXN(p.price)}
                    </span>
                    {!p.available && <Badge tone="gray">Agotado</Badge>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <aside aria-labelledby="ticket" className="grid gap-4 rounded-3xl border border-rc-200 bg-white p-5 xl:sticky xl:top-6">
        <h2 id="ticket" className="text-xl font-extrabold">Venta actual</h2>

        {loyaltyEnabled && (
          <div className="grid gap-2">
            {customer ? (
              <div className="flex items-center justify-between gap-2 rounded-2xl bg-gold-100 p-3">
                <p className="flex items-center gap-2 font-bold text-gold-700"><UserRound className="size-5" aria-hidden />{customer.full_name || 'Cliente'}: {customer.points_balance} pts</p>
                <button type="button" onClick={removeCustomer} className="min-h-10 rounded-full px-3 text-sm font-extrabold text-rc-800 hover:bg-white">Quitar</button>
              </div>
            ) : (
              <div className="flex gap-2">
                <input type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="WhatsApp del cliente (puntos)" aria-label="Teléfono del cliente para puntos" className={controlClass} />
                <Button variant="soft" onClick={findCustomer} disabled={phone.trim() === ''} loading={pending}>Buscar</Button>
              </div>
            )}
          </div>
        )}

        {lines.length === 0 ? (
          <p className="rounded-2xl bg-rc-50 p-6 text-center text-ink-soft">Toca un producto para agregarlo a la venta.</p>
        ) : (
          <ul className="grid gap-3">
            {lines.map((l) => (
              <li key={l.key} className="grid gap-1.5 border-b border-rc-100 pb-3">
                <div className="flex justify-between gap-2">
                  <span className="min-w-0">
                    <span className="font-extrabold">{l.name}</span>
                    {l.optionLabels.length > 0 && <span className="block text-sm text-ink-soft">{l.optionLabels.join(', ')}</span>}
                    {l.redeem && <Badge tone="rose">Canje {(l.pointsCost ?? 0) * l.quantity} pts</Badge>}
                  </span>
                  <span className="font-extrabold">{formatMXN(l.unitPrice * l.quantity)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="inline-flex items-center rounded-full border border-rc-200">
                    <button type="button" aria-label={`Quitar uno de ${l.name}`} onClick={() => setQty(l.key, l.quantity - 1)} className="grid size-10 place-items-center rounded-full hover:bg-rc-100"><Minus className="size-4" aria-hidden /></button>
                    <span className="min-w-8 text-center font-extrabold">{l.quantity}</span>
                    <button type="button" aria-label={`Agregar uno de ${l.name}`} onClick={() => setQty(l.key, l.quantity + 1)} className="grid size-10 place-items-center rounded-full hover:bg-rc-100"><Plus className="size-4" aria-hidden /></button>
                  </div>
                  <button type="button" aria-label={`Eliminar ${l.name}`} onClick={() => setQty(l.key, 0)} className="grid size-10 place-items-center rounded-full text-red-800 hover:bg-red-50"><Trash2 className="size-4" aria-hidden /></button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="grid gap-3">
          <fieldset className="grid grid-cols-3 gap-2">
            <legend className="mb-1 text-sm font-bold">Forma de pago</legend>
            {payOptions.map(({ key, label, icon: Icon }) => (
              <label key={key} className={cn('flex min-h-14 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-2xl border-2 text-sm font-extrabold', payment === key ? 'border-rc-600 bg-rc-50 text-rc-800' : 'border-rc-200 text-ink-soft hover:border-rc-300')}>
                <input type="radio" name="pos-payment" className="sr-only" checked={payment === key} onChange={() => setPayment(key)} />
                <Icon className="size-5" aria-hidden />
                {label}
              </label>
            ))}
          </fieldset>
          <div className="grid grid-cols-2 gap-3">
            <label className="grid gap-1 text-sm font-bold">
              Descuento ($)
              <input inputMode="decimal" value={discount} onChange={(e) => setDiscount(e.target.value)} placeholder="0" className={controlClass} />
            </label>
            {payment === 'cash' && (
              <label className="grid gap-1 text-sm font-bold">
                Recibido ($)
                <input inputMode="decimal" value={cash} onChange={(e) => setCash(e.target.value)} placeholder="Exacto" className={controlClass} />
              </label>
            )}
          </div>
          <input value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={300} placeholder="Nota de la venta (opcional)" aria-label="Nota de la venta" className={controlClass} />
        </div>

        <div className="grid gap-1 border-t border-rc-100 pt-3">
          {q && q.points_redeemed > 0 && <p className="text-sm font-bold text-gold-700">Se descontarán {q.points_redeemed} puntos.</p>}
          {q && customer && q.points_earned > 0 && <p className="text-sm font-bold text-gold-700">El cliente ganará {q.points_earned} puntos.</p>}
          {payment === 'cash' && total > 0 && <QuickCash total={total} onPick={setCash} />}
          {change !== null && <p className={cn('font-extrabold', change < 0 ? 'text-red-800' : 'text-emerald-800')}>{change < 0 ? `Faltan ${formatMXN(-change)}` : `Cambio: ${formatMXN(change)}`}</p>}
          <p className="flex items-baseline justify-between text-3xl font-black text-rc-900"><span>Total</span><span aria-live="polite">{formatMXN(total)}</span></p>
        </div>

        {(issues.length > 0 || error) && (
          <div role="alert" className="grid gap-1 rounded-2xl bg-red-100 p-3 text-sm font-bold text-red-900">
            {[...issues, ...(error ? [error] : [])].map((m) => <p key={m}>{m}</p>)}
          </div>
        )}
        <Button size="lg" onClick={charge} disabled={!canCharge} loading={pending}>Cobrar {formatMXN(total)}</Button>
      </aside>

      <ProductDialog
        product={selected}
        category={selected?.category_id ? catMap.get(selected.category_id) : null}
        onClose={() => setSelected(null)}
        onAdd={addLine}
        canRedeem={!!customer && loyaltyEnabled}
        pointsBalance={customer?.points_balance ?? 0}
      />

      <Modal open={!!done} onClose={() => setDone(null)} title="Venta registrada">
        {done && (
          <div className="grid justify-items-center gap-3 py-4 text-center">
            <span aria-hidden className="text-6xl">✅</span>
            <p className="text-3xl font-black">{done.code}</p>
            <p className="text-xl font-extrabold">{formatMXN(done.total)}</p>
            {done.change !== null && <p className="text-lg font-bold text-emerald-800">Cambio: {formatMXN(done.change)}</p>}
            <div className="mt-2 flex flex-wrap justify-center gap-3">
              <Link href={`/ticket/${done.id}?auto=1`} target="_blank" className="inline-flex min-h-12 items-center gap-2 rounded-full border border-rc-200 px-6 font-extrabold text-rc-800 hover:bg-rc-100"><Printer className="size-4" aria-hidden />Imprimir ticket</Link>
              <Button size="lg" onClick={() => setDone(null)}>Nueva venta</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

'use client';

import { LocationMap } from '@/components/ui/location-map';
import { parsePoint, type Point } from '@/lib/geo';
import { useEffect, useMemo, useState, useSyncExternalStore, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Banknote, Gift, Landmark, Store, TriangleAlert, Truck } from 'lucide-react';
import { quoteOrder, placeOrder } from '@/actions/orders';
import { Button, ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Modal } from '@/components/ui/modal';
import { QuickCash } from '@/components/ui/quick-cash';
import { CheckField, SelectField, TextAreaField, TextField } from '@/components/ui/form';
import { cartActions, cartSubtotal, useCart, type CartItem } from '@/lib/cart';
import { asapAvailable, getSlotDays } from '@/lib/schedule';
import type { PublicSettings } from '@/lib/settings';
import type { Address, DeliveryZone, Fulfillment, QuoteResponse } from '@/lib/types';
import { cn, formatMXN } from '@/lib/utils';

interface Props {
  settings: PublicSettings;
  zones: DeliveryZone[];
  user: { name: string; phone: string; email: string; pointsBalance: number; address: Address | null } | null;
}

const noopSubscribe = () => () => {};
function useMounted() {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

const toLine = (c: CartItem) => ({ productId: c.productId, quantity: c.quantity, optionIds: c.optionIds, notes: c.notes, redeem: c.redeem });

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`paso-${n}`} className="grid gap-4 border-b border-rc-100 py-6 first:pt-0 last:border-0">
      <h2 id={`paso-${n}`} className="flex items-center gap-3 text-xl font-extrabold">
        <span aria-hidden className="grid size-8 place-items-center rounded-full bg-rc-600 text-base font-extrabold text-white">
          {n}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function ChoiceCard({
  checked,
  onChange,
  disabled,
  icon,
  title,
  note,
  name,
}: {
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  icon: React.ReactNode;
  title: string;
  note?: string;
  name: string;
}) {
  return (
    <label
      className={cn(
        'flex min-h-16 cursor-pointer items-start gap-3 rounded-2xl border-2 p-4',
        checked ? 'border-rc-600 bg-rc-50' : 'border-rc-200 bg-white hover:border-rc-300',
        disabled && 'cursor-not-allowed opacity-50',
      )}
    >
      <input type="radio" name={name} checked={checked} onChange={onChange} disabled={disabled} className="sr-only" />
      <span aria-hidden className={cn('mt-0.5 shrink-0', checked ? 'text-rc-600' : 'text-ink-soft')}>
        {icon}
      </span>
      <span className="grid gap-0.5">
        <span className="font-extrabold text-rc-900">{title}</span>
        {note && <span className="text-sm text-ink-soft">{note}</span>}
      </span>
    </label>
  );
}

export function CheckoutForm({ settings, zones, user }: Props) {
  const router = useRouter();
  const mounted = useMounted();
  const cart = useCart();
  const [now] = useState(() => new Date());

  const { ordering, fulfillment: fsettings, payments, business } = settings;
  const pickupOk = fsettings.pickup.enabled;
  const deliveryOk = fsettings.delivery.enabled && zones.length > 0;

  const [fulfillment, setFulfillment] = useState<Fulfillment>(pickupOk ? 'pickup' : 'delivery');
  const [zoneId, setZoneId] = useState(user?.address?.zone_id ?? '');
  const [street, setStreet] = useState(user?.address?.street ?? '');
  const [cross, setCross] = useState(user?.address?.cross_streets ?? '');
  const [houseNumber, setHouseNumber] = useState(user?.address?.house_number ?? '');
  const [references, setReferences] = useState(user?.address?.references ?? '');
  const [point, setPoint] = useState<Point | null>(user?.address?.lat && user.address.lng ? { lat: user.address.lat, lng: user.address.lng } : null);
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [email] = useState(user?.email ?? '');
  const [whenChoice, setWhenChoice] = useState<'asap' | 'later'>('asap');
  const [dayChoice, setDayChoice] = useState('');
  const [slotChoice, setSlotChoice] = useState('');
  const [payChoice, setPayChoice] = useState<'transfer' | 'cash'>('transfer');
  const [cashTendered, setCashTendered] = useState('');
  const [notes, setNotes] = useState('');
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [consent, setConsent] = useState(!!user); // con cuenta ya se aceptó al registrarse
  const [website, setWebsite] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [review, setReview] = useState(false);
  const [pending, startTransition] = useTransition();

  const zone = fulfillment === 'delivery' ? (zones.find((z) => z.id === zoneId) ?? zones[0] ?? null) : null;

  // Pago: solo los métodos habilitados para este tipo de entrega
  const allowedPayments = (['transfer', 'cash'] as const).filter((m) => payments[m].enabled && payments[m][fulfillment]);
  const payment = allowedPayments.includes(payChoice) ? payChoice : (allowedPayments[0] ?? null);

  // Horario
  const asapOk = asapAvailable(settings, fulfillment, zone, now);
  const slotDays = useMemo(() => getSlotDays({ settings, fulfillment, zone, now }), [settings, fulfillment, zone, now]);
  const when = asapOk ? whenChoice : 'later';
  const slotDay = slotDays.find((d) => d.date === dayChoice) ?? slotDays[0];
  const slot = slotDay?.slots.find((s) => s.value === slotChoice) ?? slotDay?.slots[0];
  const scheduledFor = when === 'later' ? (slot?.value ?? null) : null;
  const noSlots = when === 'later' && !slot;

  // Cotización con precios reales del servidor
  const quoteKey = JSON.stringify({
    f: fulfillment,
    z: zone?.id ?? null,
    p: payment,
    a: ageConfirmed,
    i: cart.map((c) => [c.productId, c.quantity, c.optionIds, c.redeem ? 1 : 0, c.notes ?? '']),
  });
  const [quote, setQuote] = useState<{ key: string; res: QuoteResponse } | null>(null);
  useEffect(() => {
    if (cart.length === 0 || !payment) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const res = await quoteOrder({
        fulfillment,
        zoneId: zone?.id ?? null,
        paymentMethod: payment,
        ageConfirmed,
        items: cart.map(toLine),
      });
      if (!cancelled) setQuote({ key: quoteKey, res });
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [quoteKey, cart, fulfillment, zone, payment, ageConfirmed]);

  if (!mounted) return <div className="h-96 animate-pulse rounded-3xl bg-rc-100" aria-hidden />;

  if (!ordering.accepting) {
    return (
      <EmptyState emoji="⏸️" title="Por ahora no recibimos pedidos">
        <p>{ordering.pause_message}</p>
      </EmptyState>
    );
  }
  if (cart.length === 0) {
    return (
      <EmptyState title="Tu carrito está vacío">
        <p>Elige tus antojos y vuelve para finalizar tu pedido.</p>
        <ButtonLink href="/menu" className="mt-4">
          Ver el menú
        </ButtonLink>
      </EmptyState>
    );
  }
  if (!user && !ordering.guest_checkout) {
    return (
      <EmptyState emoji="🔐" title="Inicia sesión para pedir">
        <p>Para hacer tu pedido necesitas una cuenta. Así ganas puntos en cada compra.</p>
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          <ButtonLink href="/login?next=/checkout">Iniciar sesión</ButtonLink>
          <ButtonLink href="/registro?next=/checkout" variant="secondary">
            Crear cuenta
          </ButtonLink>
        </div>
      </EmptyState>
    );
  }

  const current = quote?.key === quoteKey ? quote.res : null;
  const q = current && current.ok ? current.quote : null;
  const quoteError = current && !current.ok ? current.error : null;
  const loading = current === null;

  const subtotal = q ? q.subtotal : cartSubtotal(cart);
  const fee = q ? q.delivery_fee : (zone?.fee ?? 0);
  const total = q ? q.total : subtotal + fee;
  const hasAlcohol = q ? q.has_alcohol : cart.some((c) => c.containsAlcohol);
  const issues = q?.issues ?? [];
  const gone = q && issues.some((i) => i.includes('ya no está disponible')) ? cart.filter((c) => !q.lines.some((l) => l.product_id === c.productId)) : [];

  const tendered = Number(cashTendered.replace(',', '.'));
  const askCash = payment === 'cash' && fulfillment === 'delivery'; // el cambio solo importa en envíos
  const cashInvalid = askCash && cashTendered.trim() !== '' && (!Number.isFinite(tendered) || tendered < total);
  const cashMissing = askCash && cashTendered.trim() === '';
  const canSubmit =
    !cashMissing && !pending && !loading && !!q && issues.length === 0 && !!payment && !noSlots && !cashInvalid && consent && (!hasAlcohol || ageConfirmed);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (fulfillment === 'delivery') setReview(true);
    else send();
  }

  function send() {
    setReview(false);
    setError(null);
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') void Notification.requestPermission();
    startTransition(async () => {
      const res = await placeOrder({
        fulfillment,
        zoneId: zone?.id ?? null,
        name,
        phone,
        email,
        address: { street, crossStreets: cross, houseNumber, references, ...point },
        scheduledFor,
        paymentMethod: payment,
        cashTendered: askCash && cashTendered.trim() !== '' ? tendered : null,
        notes,
        ageConfirmed,
        consent,
        website,
        items: cart.map(toLine),
      });
      if (res.ok) {
        cartActions.clear();
        router.push(res.url);
      } else {
        setError(res.error);
      }
    });
  }

  const lines = q
    ? q.lines.map((l) => ({
        key: `${l.product_id}-${l.options.map((o) => o.name).join(',')}-${l.is_reward}`,
        name: l.name,
        qty: l.quantity,
        detail: l.options.map((o) => o.name).join(', '),
        total: l.line_total,
        reward: l.is_reward,
      }))
    : cart.map((c) => ({ key: c.key, name: c.name, qty: c.quantity, detail: c.optionLabels.join(', '), total: c.unitPrice * c.quantity, reward: !!c.redeem }));

  return (
    <form onSubmit={submit} className="grid items-start gap-8 lg:grid-cols-[1fr_24rem]">
      <div className="rounded-3xl border border-rc-200 bg-white p-5 sm:p-8">
        <Step n={1} title="Tus datos">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Nombre" name="name" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" maxLength={80} />
            <TextField
              label="WhatsApp"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
              hint="10 dígitos. Te avisamos por aquí del estado de tu pedido."
            />
          </div>
        </Step>

        <Step n={2} title="¿Cómo lo quieres?">
          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="sr-only">Tipo de entrega</legend>
            <ChoiceCard
              name="fulfillment"
              checked={fulfillment === 'pickup'}
              onChange={() => setFulfillment('pickup')}
              disabled={!pickupOk}
              icon={<Store className="size-6" />}
              title="Recoger en tienda"
              note={pickupOk ? 'Sin costo de envío' : 'No disponible por ahora'}
            />
            <ChoiceCard
              name="fulfillment"
              checked={fulfillment === 'delivery'}
              onChange={() => setFulfillment('delivery')}
              disabled={!deliveryOk}
              icon={<Truck className="size-6" />}
              title="Envío a domicilio"
              note={deliveryOk ? fsettings.delivery.instructions || 'Llevamos tu pedido a casa' : 'No disponible por ahora'}
            />
          </fieldset>

          {fulfillment === 'pickup' ? (
            <p className="rounded-2xl bg-rc-50 p-4 text-ink-soft">
              {fsettings.pickup.instructions} <strong className="text-rc-900">{business.address}, {business.city}.</strong>
            </p>
          ) : (
            <div className="grid gap-4">
              <SelectField label="Zona de entrega" name="zone" value={zone?.id ?? ''} onChange={(e) => setZoneId(e.target.value)}>
                {zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name}, envío {formatMXN(z.fee)}
                    {z.min_order > 0 ? `, mínimo ${formatMXN(z.min_order)}` : ''}
                  </option>
                ))}
              </SelectField>
              <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
                <TextField label="Calle" name="street" value={street} onChange={(e) => setStreet(e.target.value)} required autoComplete="address-line1" maxLength={120} placeholder="Ej. Calle 12" />
                <TextField label="Número" name="house" value={houseNumber} onChange={(e) => setHouseNumber(e.target.value)} maxLength={30} autoComplete="off" />
              </div>
              <TextField label="Cruzamientos" name="cross" value={cross} onChange={(e) => setCross(e.target.value)} maxLength={120} placeholder="Ej. x 23 y 25" />
              <TextField label="Referencias" name="references" value={references} onChange={(e) => setReferences(e.target.value)} maxLength={200} hint="Color de la casa, portón, tienda cercana…" />
              <div className="sm:col-span-full"><LocationMap value={point} center={parsePoint(business.coords)} onChange={setPoint} /></div>
            </div>
          )}
        </Step>

        <Step n={3} title="¿Cuándo?">
          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="sr-only">Hora del pedido</legend>
            <ChoiceCard
              name="when"
              checked={when === 'asap'}
              onChange={() => setWhenChoice('asap')}
              disabled={!asapOk}
              icon={<span className="text-xl">⚡</span>}
              title="Lo antes posible"
              note={asapOk ? 'Empezamos a prepararlo en cuanto lo confirmemos' : 'Ahora no disponible: programa tu pedido'}
            />
            <ChoiceCard
              name="when"
              checked={when === 'later'}
              onChange={() => setWhenChoice('later')}
              icon={<span className="text-xl">🗓️</span>}
              title="Programar"
              note="Elige el día y la hora"
            />
          </fieldset>
          {when === 'later' &&
            (slotDays.length === 0 ? (
              <p role="alert" className="flex items-start gap-2 rounded-2xl bg-amber-50 p-4 font-semibold text-amber-900">
                <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
                No hay horarios disponibles en los próximos días para esta opción. Prueba con otra zona o con recoger en tienda.
              </p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <SelectField label="Día" name="day" value={slotDay?.date ?? ''} onChange={(e) => { setDayChoice(e.target.value); setSlotChoice(''); }}>
                  {slotDays.map((d) => (
                    <option key={d.date} value={d.date}>
                      {d.label}
                    </option>
                  ))}
                </SelectField>
                <SelectField label="Hora" name="slot" value={slot?.value ?? ''} onChange={(e) => setSlotChoice(e.target.value)}>
                  {slotDay?.slots.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </SelectField>
              </div>
            ))}
        </Step>

        <Step n={4} title="Forma de pago">
          {allowedPayments.length === 0 ? (
            <p role="alert" className="rounded-2xl bg-amber-50 p-4 font-semibold text-amber-900">
              No hay métodos de pago disponibles para este tipo de entrega. Escríbenos por WhatsApp.
            </p>
          ) : (
            <fieldset className="grid gap-3 sm:grid-cols-2">
              <legend className="sr-only">Método de pago</legend>
              {allowedPayments.map((m) => (
                <ChoiceCard
                  key={m}
                  name="payment"
                  checked={payment === m}
                  onChange={() => setPayChoice(m)}
                  icon={m === 'transfer' ? <Landmark className="size-6" /> : <Banknote className="size-6" />}
                  title={m === 'transfer' ? 'Transferencia' : fulfillment === 'delivery' ? 'Efectivo al recibir' : 'Efectivo al recoger'}
                  note={payments[m].instructions}
                />
              ))}
            </fieldset>
          )}
          {payment === 'transfer' && <p className="rounded-2xl bg-rc-50 p-4 text-ink-soft">Al confirmar tu pedido te mostraremos los datos bancarios para pagar y podrás subir tu comprobante.</p>}
          {askCash && (
            <div className="grid gap-2">
              <TextField
                label="¿Con cuánto pagarás?"
                name="cash"
                inputMode="decimal"
                value={cashTendered}
                onChange={(e) => setCashTendered(e.target.value)}
                placeholder={`Ej. ${Math.ceil(total / 50) * 50 || 100}`}
                error={cashInvalid ? `Debe ser al menos ${formatMXN(total)}` : undefined}
                hint="Así llevamos tu cambio listo."
              />
              <QuickCash total={total} onPick={setCashTendered} />
              {!cashInvalid && cashTendered.trim() !== '' && Number.isFinite(tendered) && (
                <p className="font-bold text-rc-700">Tu cambio será de {formatMXN(Math.max(0, tendered - total))}.</p>
              )}
            </div>
          )}
        </Step>

        <Step n={5} title="Últimos detalles">
          <TextAreaField label="Notas para todo el pedido (opcional)" name="notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={300} rows={2} />
          {hasAlcohol && (
            <CheckField
              checked={ageConfirmed}
              onChange={(e) => setAgeConfirmed(e.target.checked)}
              label={<><strong>Confirmo que soy mayor de 18 años</strong> y mostraré una identificación al recibir mi pedido si me la piden.</>}
            />
          )}
          {!user && (
          <CheckField
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            label={
              <>
                He leído el{' '}
                <Link href="/privacidad" target="_blank" className="font-bold text-rc-700 underline">
                  Aviso de privacidad
                </Link>{' '}
                y los{' '}
                <Link href="/terminos" target="_blank" className="font-bold text-rc-700 underline">
                  Términos
                </Link>
                .
              </>
            }
          />
          )}
          <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
            <label>
              No llenar este campo
              <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
            </label>
          </div>
        </Step>
      </div>

      <aside aria-labelledby="resumen" className="grid gap-4 rounded-3xl bg-rc-900 p-6 text-white lg:sticky lg:top-24">
        <h2 id="resumen" className="text-xl font-extrabold text-white">
          Tu pedido
        </h2>
        {gone.map((c) => (
          <p key={c.key} role="alert" className="rounded-2xl bg-red-100 p-3 font-bold text-red-900">
            {c.name} ya no está disponible. <button type="button" onClick={() => cartActions.remove(c.key)} className="min-h-11 underline">Quitar</button>
          </p>
        ))}
        <ul className="grid gap-3">
          {lines.map((l) => (
            <li key={l.key} className="flex justify-between gap-3">
              <span className="min-w-0">
                <span className="font-bold">
                  {l.qty} × {l.name}
                </span>
                {l.detail && <span className="block text-sm text-rc-200">{l.detail}</span>}
                {l.reward && <span className="block text-sm font-bold text-gold-300">Canje con puntos</span>}
              </span>
              <span className="shrink-0 font-bold">{l.total > 0 ? formatMXN(l.total) : 'Gratis'}</span>
            </li>
          ))}
        </ul>
        <dl className="grid gap-2 border-t border-white/20 pt-4">
          <div className="flex justify-between">
            <dt>Subtotal</dt>
            <dd>{formatMXN(subtotal)}</dd>
          </div>
          {fulfillment === 'delivery' && (
            <div className="flex justify-between">
              <dt>Envío{zone ? ` a ${zone.name}` : ''}</dt>
              <dd>{formatMXN(fee)}</dd>
            </div>
          )}
          <div className="flex justify-between text-2xl font-extrabold">
            <dt>Total</dt>
            <dd aria-live="polite">{formatMXN(total)}</dd>
          </div>
        </dl>

        {q && (q.points_redeemed > 0 || q.points_earned > 0 || (!user && q.potential_points > 0)) && (
          <div className="flex items-start gap-3 rounded-2xl bg-white/10 p-4 text-sm">
            <Gift className="mt-0.5 size-5 shrink-0 text-gold-300" aria-hidden />
            <div className="grid gap-1">
              {q.points_redeemed > 0 && <p>Usarás <strong>{q.points_redeemed} puntos</strong> en este pedido.</p>}
              {user && q.points_earned > 0 && <p>Ganarás <strong>{q.points_earned} puntos</strong> cuando tu pedido se complete.</p>}
              {!user && q.potential_points > 0 && (
                <p>
                  Con una cuenta ganarías <strong>{q.potential_points} puntos</strong> en este pedido.{' '}
                  <Link href="/registro?next=/checkout" className="font-bold text-gold-300 underline">
                    Crear cuenta
                  </Link>
                </p>
              )}
            </div>
          </div>
        )}

        {(issues.length > 0 || quoteError || error) && (
          <div role="alert" className="grid gap-1 rounded-2xl bg-red-100 p-4 text-sm font-bold text-red-900">
            {[...issues, ...(quoteError ? [quoteError] : []), ...(error ? [error] : [])].map((m) => (
              <p key={m}>{m}</p>
            ))}
          </div>
        )}

        <Button type="submit" size="lg" disabled={!canSubmit} loading={pending} className="bg-white! text-rc-900! hover:bg-rc-100! active:bg-rc-200!">
          {pending ? 'Enviando tu pedido…' : loading ? 'Calculando…' : cashMissing ? 'Dinos con cuánto pagarás' : `${fulfillment === 'delivery' ? 'Revisar' : 'Enviar'} pedido por ${formatMXN(total)}`}
        </Button>
        <p className="text-center text-xs text-rc-200">Al confirmar no se hace ningún cargo en línea. Pagas por transferencia o en efectivo.</p>
      </aside>
      <Modal open={review} onClose={() => setReview(false)} title="¿Está todo bien?" footer={
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="secondary" onClick={() => setReview(false)}>Corregir</Button>
          <Button onClick={send}>Sí, enviar pedido</Button>
        </div>
      }>
        <ul className="grid gap-3 text-lg">
          <li>{lines.map((l) => `${l.qty} × ${l.name}`).join(', ')}</li>
          <li><strong>{fulfillment === 'delivery' ? 'Te lo llevamos a: ' : 'Recoges en tienda'}</strong>{fulfillment === 'delivery' && `${street} ${houseNumber}, ${cross}. ${references}`}{fulfillment === 'delivery' && <span className="block">{point ? '📍 Con ubicación en el mapa' : '⚠️ No marcaste tu ubicación en el mapa'}</span>}</li>
          <li>¿Este es tu número? <strong>{phone}</strong></li>
          <li>Total: <strong>{formatMXN(total)}</strong></li>
          {askCash && <li>Pagas con {formatMXN(tendered)} y recibes <strong>{formatMXN(Math.max(0, tendered - total))} de cambio</strong></li>}
        </ul>
      </Modal>
    </form>
  );
}

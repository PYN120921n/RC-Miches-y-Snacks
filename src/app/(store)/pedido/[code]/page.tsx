import { payOnline } from '@/actions/pay';
import { buttonClass } from '@/components/ui/button';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Check, MapPin, MessageCircle, Store, TriangleAlert, Truck } from 'lucide-react';
import { AutoRefresh, CopyButton, ProofUploader, StatusAlerts } from '@/components/store/order-widgets';
import { Badge } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/button';
import { getUser } from '@/lib/auth';
import { getSettings } from '@/lib/data';
import { SITE_URL } from '@/lib/env';
import { PAYMENT_METHOD_LABEL, PAYMENT_STATUS_LABEL, PAYMENT_STATUS_TONE, STATUS_TONE, statusLabel, trackerSteps } from '@/lib/order-status';
import { mergeSettings } from '@/lib/settings';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import type { Order, OrderEvent, OrderItem } from '@/lib/types';
import { cn, formatDateTime, formatMXN, formatPhone, isUuid } from '@/lib/utils';
import { orderToStoreMessage, waLink } from '@/lib/whatsapp';

export const metadata: Metadata = { title: 'Seguimiento de tu pedido', robots: { index: false, follow: false } };

type FullOrder = Order & { order_items: OrderItem[]; order_events: OrderEvent[] };
const SELECT = '*, order_items(*), order_events(*)';

async function loadOrder(code: string, token: string | undefined): Promise<FullOrder | null> {
  if (token && isUuid(token)) {
    const { data } = await createServiceClient().from('orders').select(SELECT).eq('code', code).eq('tracking_token', token).maybeSingle();
    return (data as unknown as FullOrder | null) ?? null;
  }
  if (!(await getUser())) return null;
  const supabase = await createClient();
  const { data } = await supabase.from('orders').select(SELECT).eq('code', code).maybeSingle();
  return (data as unknown as FullOrder | null) ?? null;
}

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ t?: string; nuevo?: string }>;
}) {
  const { code } = await params;
  const { t, nuevo } = await searchParams;
  if (!/^RC-\d{4,}$/.test(code)) notFound();

  const order = await loadOrder(code, t);
  if (!order) notFound();

  const settings = await getSettings();
  const tz = settings.hours.timezone;
  const finished = order.status === 'completed' || order.status === 'cancelled';
  const needsPayment = order.payment_method === 'transfer' && order.payment_status !== 'paid' && !finished;

  let bank = settings.bank_account;
  if (needsPayment) {
    const { data } = await createServiceClient().from('settings').select('key, value').eq('key', 'bank_account');
    bank = mergeSettings((data ?? []) as { key: string; value: unknown }[]).bank_account;
  }

  const steps = trackerSteps(order);
  const currentIdx = order.status === 'cancelled' ? -1 : steps.findIndex((s) => s.key === order.status);
  const trackingUrl = `${SITE_URL}/pedido/${order.code}?t=${order.tracking_token}`;
  const addr = order.address;

  return (
    <div className="mx-auto grid w-full max-w-3xl gap-6 px-4 py-8">
      <AutoRefresh active={!finished} seconds={10} />
      <StatusAlerts label={statusLabel(order.status, order.fulfillment)} active={!finished} code={order.code} token={order.tracking_token} />
      {nuevo && (
        <div role="status" className="flex items-start gap-3 rounded-3xl bg-emerald-100 p-5 text-emerald-950">
          <Check className="mt-0.5 size-6 shrink-0" aria-hidden />
          <div>
            <p className="text-xl font-extrabold">¡Recibimos tu pedido!</p>
            <p>Guarda esta página: aquí puedes seguir el estado de tu pedido en cualquier momento.</p>
          </div>
        </div>
      )}

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-ink-soft">Pedido</p>
          <h1 className="text-4xl font-black">{order.code}</h1>
          <p className="text-ink-soft">{formatDateTime(order.created_at, tz)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone={STATUS_TONE[order.status]} className="px-4 py-1.5 text-sm">
            {statusLabel(order.status, order.fulfillment)}
          </Badge>
          <Badge tone={PAYMENT_STATUS_TONE[order.payment_status]} className="px-4 py-1.5 text-sm">
            {PAYMENT_STATUS_LABEL[order.payment_status]}
          </Badge>
        </div>
      </header>

      {order.scheduled_for && (
        <p className="rounded-2xl bg-rc-100 px-5 py-3 font-bold text-rc-900">
          Programado para el {formatDateTime(order.scheduled_for, tz)}
        </p>
      )}

      {order.status === 'cancelled' ? (
        <div role="alert" className="flex items-start gap-3 rounded-3xl bg-red-100 p-5 text-red-950">
          <TriangleAlert className="mt-0.5 size-6 shrink-0" aria-hidden />
          <div>
            <p className="text-xl font-extrabold">Pedido cancelado</p>
            {order.cancel_reason && <p>{order.cancel_reason}</p>}
            {order.points_redeemed > 0 && <p>Tus {order.points_redeemed} puntos canjeados ya se devolvieron a tu cuenta.</p>}
          </div>
        </div>
      ) : (
        <ol aria-label="Progreso del pedido" className="grid gap-0 rounded-3xl border border-rc-200 bg-white p-5 sm:p-6">
          {steps.map((s, i) => {
            const done = order.status === 'completed' || i < currentIdx;
            const current = !done && i === currentIdx;
            return (
              <li key={s.key} aria-current={current ? 'step' : undefined} className="relative flex items-center gap-4 py-2.5">
                {i < steps.length - 1 && <span aria-hidden className={cn('absolute left-[1.05rem] top-9 h-full w-0.5', done ? 'bg-rc-600' : 'bg-rc-200')} />}
                <span
                  aria-hidden
                  className={cn(
                    'relative z-10 grid size-9 shrink-0 place-items-center rounded-full border-2 text-sm font-extrabold',
                    done && 'border-rc-600 bg-rc-600 text-white',
                    current && 'border-rc-600 bg-white text-rc-600 ring-4 ring-rc-200',
                    !done && !current && 'border-rc-200 bg-white text-ink-soft',
                  )}
                >
                  {done ? <Check className="size-4" /> : i + 1}
                </span>
                <span className={cn('text-lg', current ? 'font-extrabold text-rc-900' : done ? 'font-bold text-rc-900' : 'text-ink-soft')}>
                  {s.label}
                  {s.key === 'pending' && order.seen_at && (
                    <span className="block text-sm font-normal text-ink-soft">Visto por el negocio · {formatDateTime(order.seen_at, tz)}</span>
                  )}
                  {current && <span className="sr-only"> (paso actual)</span>}
                </span>
              </li>
            );
          })}
        </ol>
      )}

      {needsPayment && (
        <section aria-labelledby="pago" className="grid gap-4 rounded-3xl border-2 border-rc-600 bg-white p-5 sm:p-6">
          <h2 id="pago" className="text-2xl font-extrabold">
            Paga por transferencia
          </h2>
          <p>
            Transfiere <strong>{formatMXN(order.total)}</strong> y usa como concepto <strong>{order.code}</strong>. Preparamos tu pedido en cuanto confirmemos el pago.
          </p>
          {bank.clabe || bank.account_number || bank.card_number ? (
            <dl className="divide-y divide-rc-100 rounded-2xl bg-rc-50 px-4">
              {[
                ['Banco', bank.bank],
                ['A nombre de', bank.beneficiary],
                ['CLABE', bank.clabe],
                ['Número de cuenta', bank.account_number],
                ['Tarjeta', bank.card_number],
                ['Monto', formatMXN(order.total)],
                ['Concepto', order.code],
              ]
                .filter(([, v]) => v)
                .map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between gap-3 py-2">
                    <div className="min-w-0">
                      <dt className="text-sm text-ink-soft">{label}</dt>
                      <dd className="break-all text-lg font-extrabold">{value}</dd>
                    </div>
                    <CopyButton value={String(value)} label={String(label).toLowerCase()} />
                  </div>
                ))}
            </dl>
          ) : (
            <p role="alert" className="rounded-2xl bg-amber-50 p-4 font-semibold text-amber-900">
              Todavía no tenemos los datos bancarios en el sistema. Escríbenos por WhatsApp y te los enviamos.
            </p>
          )}
          {bank.reference_hint && <p className="text-sm text-ink-soft">{bank.reference_hint}</p>}
          {order.payment_status === 'proof_uploaded' && (
            <p role="status" className="rounded-2xl bg-sky-50 p-4 font-bold text-sky-950">
              Recibimos tu comprobante y lo estamos revisando. Te avisaremos por WhatsApp.
            </p>
          )}
          {process.env.MERCADOPAGO_ACCESS_TOKEN && (
            <form action={payOnline} className="grid">
              <input type="hidden" name="code" value={order.code} />
              <input type="hidden" name="token" value={order.tracking_token} />
              <button className={buttonClass('primary', 'lg')}>Pagar en línea con Mercado Pago</button>
            </form>
          )}
          <ProofUploader code={order.code} token={order.tracking_token} replace={order.payment_status === 'proof_uploaded'} />
        </section>
      )}

      {order.payment_method === 'cash' && !finished && (
        <p className="rounded-2xl bg-rc-100 px-5 py-4">
          Pagarás <strong>{formatMXN(order.total)}</strong> en efectivo {order.fulfillment === 'delivery' ? 'al recibir tu pedido' : 'al recoger tu pedido'}.
          {order.cash_tendered ? ` Pagarás con ${formatMXN(order.cash_tendered)}; tu cambio será de ${formatMXN(Math.max(0, order.cash_tendered - order.total))}.` : ''}
        </p>
      )}

      <section aria-labelledby="detalle" className="grid gap-4 rounded-3xl border border-rc-200 bg-white p-5 sm:p-6">
        <h2 id="detalle" className="text-2xl font-extrabold">
          Detalle del pedido
        </h2>
        <ul className="grid gap-3">
          {order.order_items.map((i) => (
            <li key={i.id} className="flex justify-between gap-3">
              <span className="min-w-0">
                <span className="font-bold">
                  {i.quantity} × {i.name}
                </span>
                {i.options.length > 0 && <span className="block text-sm text-ink-soft">{i.options.map((o) => o.name).join(', ')}</span>}
                {i.notes && <span className="block text-sm italic text-ink-soft">“{i.notes}”</span>}
                {i.is_reward && <span className="block text-sm font-bold text-gold-700">Canje de {i.points_cost} puntos</span>}
              </span>
              <span className="shrink-0 font-bold">{i.line_total > 0 ? formatMXN(i.line_total) : 'Gratis'}</span>
            </li>
          ))}
        </ul>
        <dl className="grid gap-1.5 border-t border-rc-100 pt-3">
          <div className="flex justify-between">
            <dt>Subtotal</dt>
            <dd>{formatMXN(order.subtotal)}</dd>
          </div>
          {order.delivery_fee > 0 && (
            <div className="flex justify-between">
              <dt>Envío</dt>
              <dd>{formatMXN(order.delivery_fee)}</dd>
            </div>
          )}
          {order.discount > 0 && (
            <div className="flex justify-between">
              <dt>Descuento</dt>
              <dd>−{formatMXN(order.discount)}</dd>
            </div>
          )}
          <div className="flex justify-between text-xl font-extrabold">
            <dt>Total</dt>
            <dd>{formatMXN(order.total)}</dd>
          </div>
        </dl>
        {order.user_id && order.points_earned > 0 && order.status !== 'cancelled' && (
          <p className="rounded-2xl bg-gold-100 px-4 py-3 font-bold text-gold-700">
            {order.status === 'completed' ? `Ganaste ${order.points_earned} puntos con este pedido.` : `Ganarás ${order.points_earned} puntos cuando tu pedido se complete.`}
          </p>
        )}
      </section>

      <section aria-labelledby="entrega" className="grid gap-2 rounded-3xl border border-rc-200 bg-white p-5 sm:p-6">
        <h2 id="entrega" className="flex items-center gap-2 text-2xl font-extrabold">
          {order.fulfillment === 'delivery' ? <Truck className="size-6 text-rc-600" aria-hidden /> : <Store className="size-6 text-rc-600" aria-hidden />}
          {order.fulfillment === 'delivery' ? 'Entrega a domicilio' : 'Recoger en tienda'}
        </h2>
        {order.fulfillment === 'delivery' && addr ? (
          <p className="flex items-start gap-2">
            <MapPin className="mt-1 size-5 shrink-0 text-rc-600" aria-hidden />
            <span>
              {[addr.street, addr.house_number && `#${addr.house_number}`, addr.cross_streets].filter(Boolean).join(' ')}
              {order.zone_name && `, ${order.zone_name}`}
              {addr.references && (
                <span className="block text-ink-soft">Referencias: {addr.references}</span>
              )}
            </span>
          </p>
        ) : (
          <p>
            {settings.business.address}, {settings.business.city}
          </p>
        )}
        <p className="text-ink-soft">
          A nombre de {order.customer_name} · {formatPhone(order.customer_phone)}
        </p>
        {order.notes && <p className="text-ink-soft">Notas: {order.notes}</p>}
      </section>

      <div className="flex flex-wrap gap-3">
        <a
          href={waLink(
            settings.business.phone,
            orderToStoreMessage({
              businessName: settings.business.name,
              code: order.code,
              total: order.total,
              fulfillment: order.fulfillment,
              paymentMethod: PAYMENT_METHOD_LABEL[order.payment_method].toLowerCase(),
              trackingUrl,
            }),
          )}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-12 items-center gap-2 rounded-full bg-emerald-700 px-6 font-extrabold text-white hover:bg-emerald-800"
        >
          <MessageCircle className="size-5" aria-hidden />
          Escribir por WhatsApp
        </a>
        <ButtonLink href="/menu" variant="secondary" size="lg">
          Seguir comprando
        </ButtonLink>
      </div>
    </div>
  );
}

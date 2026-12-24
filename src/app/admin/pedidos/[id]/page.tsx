import { OrderPoint } from '@/components/ui/location-map';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, MapPin } from 'lucide-react';
import { OrderActions } from '@/components/admin/order-actions';
import { Badge } from '@/components/ui/badge';
import { requireStaff } from '@/lib/auth';
import { getSettings } from '@/lib/data';
import { SITE_URL } from '@/lib/env';
import { PAYMENT_METHOD_LABEL, PAYMENT_STATUS_LABEL, PAYMENT_STATUS_TONE, STATUS_TONE, statusLabel } from '@/lib/order-status';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import type { Order, OrderEvent, OrderItem } from '@/lib/types';
import { formatDateTime, formatMXN, formatPhone, isUuid } from '@/lib/utils';
import { statusMessageToCustomer, waLink } from '@/lib/whatsapp';

export const metadata: Metadata = { title: 'Detalle del pedido' };

type FullOrder = Order & { order_items: OrderItem[]; order_events: OrderEvent[] };

export default async function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  await requireStaff(`/admin/pedidos/${id}`);

  const supabase = await createClient();
  const { data } = await supabase.from('orders').select('*, order_items(*), order_events(*)').eq('id', id).maybeSingle();
  const order = data as unknown as FullOrder | null;
  if (!order) notFound();
  if (!order.seen_at) await supabase.rpc('mark_order_seen', { p_order: id });

  const settings = await getSettings();
  const tz = settings.hours.timezone;
  const { business } = settings;

  let proofUrl: string | null = null;
  if (order.payment_proof_path) {
    const signed = await createServiceClient().storage.from('payment-proofs').createSignedUrl(order.payment_proof_path, 600);
    proofUrl = signed.data?.signedUrl ?? null;
  }

  const trackingUrl = `${SITE_URL}/pedido/${order.code}?t=${order.tracking_token}`;
  const hasPhone = /^\d{10}$/.test(order.customer_phone) && order.customer_phone !== '0000000000';
  // Un solo mensaje, con el estado actual y el enlace de seguimiento.
  const whatsapp = hasPhone
    ? waLink(order.customer_phone, statusMessageToCustomer({ businessName: business.name, customerName: order.customer_name, code: order.code, fulfillment: order.fulfillment, status: order.status, trackingUrl }))
    : null;
  const events = [...order.order_events].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const addr = order.address;

  return (
    <div className="grid gap-6">
      <Link href="/admin/pedidos" className="inline-flex min-h-11 w-fit items-center gap-2 font-extrabold text-rc-700 hover:underline">
        <ArrowLeft className="size-4" aria-hidden />
        Volver a pedidos
      </Link>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-4xl font-black">{order.code}</h1>
          <p className="text-ink-soft">{formatDateTime(order.created_at, tz)}{order.channel === 'pos' ? ' · Mostrador' : ''}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={STATUS_TONE[order.status]} className="px-4 py-1.5 text-sm">{statusLabel(order.status, order.fulfillment)}</Badge>
          <Badge tone={PAYMENT_STATUS_TONE[order.payment_status]} className="px-4 py-1.5 text-sm">{PAYMENT_METHOD_LABEL[order.payment_method]}: {PAYMENT_STATUS_LABEL[order.payment_status]}</Badge>
        </div>
      </header>

      {order.scheduled_for && <p className="rounded-2xl bg-rc-100 px-5 py-3 text-lg font-extrabold text-rc-900">Programado para {formatDateTime(order.scheduled_for, tz)}</p>}
      {order.status === 'cancelled' && <p role="status" className="rounded-2xl bg-red-100 px-5 py-3 font-bold text-red-950">Cancelado{order.cancel_reason ? `: ${order.cancel_reason}` : ''}</p>}

      <div className="grid items-start gap-6 lg:grid-cols-[1.2fr_1fr]">
        <div className="grid gap-6">
          <section aria-labelledby="items" className="grid gap-4 rounded-3xl border border-rc-200 bg-white p-5">
            <h2 id="items" className="text-xl font-extrabold">Productos</h2>
            <ul className="grid gap-3">
              {order.order_items.map((i) => (
                <li key={i.id} className="flex justify-between gap-3">
                  <span className="min-w-0">
                    <span className="text-lg font-extrabold">{i.quantity} × {i.name}</span>
                    {i.options.length > 0 && <span className="block text-ink-soft">{i.options.map((o) => o.name).join(', ')}</span>}
                    {i.notes && <span className="block font-bold text-rc-700">Nota: {i.notes}</span>}
                    {i.is_reward && <span className="block text-sm font-bold text-gold-700">Canje de {i.points_cost} puntos</span>}
                  </span>
                  <span className="shrink-0 font-bold">{i.line_total > 0 ? formatMXN(i.line_total) : 'Gratis'}</span>
                </li>
              ))}
            </ul>
            <dl className="grid gap-1.5 border-t border-rc-100 pt-3">
              <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatMXN(order.subtotal)}</dd></div>
              {order.delivery_fee > 0 && <div className="flex justify-between"><dt>Envío</dt><dd>{formatMXN(order.delivery_fee)}</dd></div>}
              {order.discount > 0 && <div className="flex justify-between"><dt>Descuento</dt><dd>−{formatMXN(order.discount)}</dd></div>}
              <div className="flex justify-between text-2xl font-black"><dt>Total</dt><dd>{formatMXN(order.total)}</dd></div>
              {order.payment_method === 'cash' && order.cash_tendered != null && (
                <div className="flex justify-between text-ink-soft"><dt>Paga con {formatMXN(order.cash_tendered)}</dt><dd>Cambio {formatMXN(Math.max(0, order.cash_tendered - order.total))}</dd></div>
              )}
            </dl>
            {order.notes && <p className="rounded-xl bg-amber-50 px-4 py-3 font-bold text-amber-950">Notas del pedido: {order.notes}</p>}
          </section>

          <section aria-labelledby="cliente" className="grid gap-2 rounded-3xl border border-rc-200 bg-white p-5">
            <h2 id="cliente" className="text-xl font-extrabold">Cliente y entrega</h2>
            <p className="text-lg font-bold">{order.customer_name}</p>
            <p className="flex flex-wrap items-center gap-3">
              {formatPhone(order.customer_phone)}
            </p>
            {order.customer_email && <p className="text-ink-soft">{order.customer_email}</p>}
            {order.fulfillment === 'delivery' && addr ? (
              <div className="grid gap-3">
<p className="flex items-start gap-2 rounded-2xl bg-rc-50 p-3">
                <MapPin className="mt-1 size-5 shrink-0 text-rc-600" aria-hidden />
                <span>
                  <strong>{order.zone_name}</strong>: {[addr.street, addr.house_number && `#${addr.house_number}`, addr.cross_streets].filter(Boolean).join(' ')}
                  {addr.references && <span className="mt-1 block rounded-lg bg-amber-100 px-2 py-1 font-bold text-amber-950">Referencias: {addr.references}</span>}
                </span>
              </p>
{addr.lat && addr.lng ? <OrderPoint lat={addr.lat} lng={addr.lng} /> : null}
</div>
            ) : (
              <p className="text-ink-soft">{order.channel === 'pos' ? 'Venta en mostrador' : 'Recoge en tienda'}</p>
            )}
            {order.user_id && <p className="text-sm text-ink-soft">Cuenta de cliente · {order.points_earned} pts por ganar · {order.points_redeemed} pts canjeados</p>}
          </section>
        </div>

        <div className="grid gap-6">
          <div className="rounded-3xl border border-rc-200 bg-white p-5">
            <OrderActions
              orderId={order.id}
              status={order.status}
              fulfillment={order.fulfillment}
              paymentMethod={order.payment_method}
              paymentStatus={order.payment_status}
              proofUrl={proofUrl}
              whatsapp={whatsapp}
              needsTransferOk={settings.ordering.transfer_requires_confirmation}
              total={formatMXN(order.total)}
            />
          </div>
          <section aria-labelledby="historial" className="rounded-3xl border border-rc-200 bg-white p-5">
            <h2 id="historial" className="mb-2 text-xl font-extrabold">Historial</h2>
            <ul className="grid gap-1.5 text-sm text-ink-soft">
              {events.map((e) => (
                <li key={e.id}>
                  <time dateTime={e.created_at} className="font-bold text-rc-900">{formatDateTime(e.created_at, tz)}</time>
                  {e.note ? `: ${e.note}` : e.status ? `: ${statusLabel(e.status, order.fulfillment)}` : ''}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}

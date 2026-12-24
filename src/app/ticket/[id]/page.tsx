import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PrintButton } from '@/components/admin/print-button';
import { requireStaff } from '@/lib/auth';
import { getSettings } from '@/lib/data';
import { PAYMENT_METHOD_LABEL } from '@/lib/order-status';
import { createClient } from '@/lib/supabase/server';
import type { Order, OrderItem } from '@/lib/types';
import { formatDateTime, formatMXN2, formatPhone, isUuid } from '@/lib/utils';

export const metadata: Metadata = { title: 'Ticket', robots: { index: false, follow: false } };

export default async function TicketPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ auto?: string }> }) {
  const { id } = await params;
  const { auto } = await searchParams;
  if (!isUuid(id)) notFound();
  await requireStaff(`/ticket/${id}`);

  const supabase = await createClient();
  const { data } = await supabase.from('orders').select('*, order_items(*)').eq('id', id).maybeSingle();
  const order = data as unknown as (Order & { order_items: OrderItem[] }) | null;
  if (!order) notFound();
  const { business, hours } = await getSettings();
  const addr = order.address;
  const line = <hr className="my-2 border-t border-dashed border-black" />;

  return (
    <main id="contenido" className="min-h-dvh bg-stone-200 p-4 print:bg-white print:p-0">
      <PrintButton auto={auto === '1'} />
      <div className={`mx-auto ${business.ticket_width === '58' ? 'w-[58mm]' : 'w-[80mm]'} max-w-full bg-white p-3 font-mono text-[12px] leading-snug text-black`}>
        <p className="text-center text-base font-bold">{business.name}</p>
        <p className="text-center">{business.address}</p>
        <p className="text-center">{business.city}</p>
        <p className="text-center">Tel. {formatPhone(business.phone)}</p>
        {line}
        <p className="text-base font-bold">Pedido {order.code}</p>
        <p>{formatDateTime(order.created_at, hours.timezone)}</p>
        <p>{order.channel === 'pos' ? 'Mostrador' : order.fulfillment === 'delivery' ? 'Envío a domicilio' : 'Para recoger'}</p>
        {order.scheduled_for && <p>Programado: {formatDateTime(order.scheduled_for, hours.timezone)}</p>}
        <p>Cliente: {order.customer_name}</p>
        {order.customer_phone !== '0000000000' && <p>Tel: {formatPhone(order.customer_phone)}</p>}
        {order.fulfillment === 'delivery' && addr && (
          <p>
            Entrega: {order.zone_name}, {[addr.street, addr.house_number && `#${addr.house_number}`, addr.cross_streets].filter(Boolean).join(' ')}
            {addr.references ? ` (${addr.references})` : ''}
          </p>
        )}
        {line}
        {order.order_items.map((i) => (
          <div key={i.id} className="mb-1">
            <div className="flex justify-between gap-2">
              <span>{i.quantity} x {i.name}</span>
              <span>{i.line_total > 0 ? formatMXN2(i.line_total) : 'Canje'}</span>
            </div>
            {i.options.length > 0 && <p className="pl-3">{i.options.map((o) => o.name).join(', ')}</p>}
            {i.notes && <p className="pl-3">* {i.notes}</p>}
          </div>
        ))}
        {line}
        <div className="flex justify-between"><span>Subtotal</span><span>{formatMXN2(order.subtotal)}</span></div>
        {order.delivery_fee > 0 && <div className="flex justify-between"><span>Envío</span><span>{formatMXN2(order.delivery_fee)}</span></div>}
        {order.discount > 0 && <div className="flex justify-between"><span>Descuento</span><span>-{formatMXN2(order.discount)}</span></div>}
        <div className="flex justify-between text-base font-bold"><span>TOTAL</span><span>{formatMXN2(order.total)}</span></div>
        <p>Pago: {PAYMENT_METHOD_LABEL[order.payment_method]} ({order.payment_status === 'paid' ? 'pagado' : 'pendiente'})</p>
        {order.payment_method === 'cash' && order.cash_tendered != null && (
          <p>Recibido {formatMXN2(order.cash_tendered)} · Cambio {formatMXN2(Math.max(0, order.cash_tendered - order.total))}</p>
        )}
        {order.notes && <p>Notas: {order.notes}</p>}
        {order.points_redeemed > 0 && <p>Puntos canjeados: {order.points_redeemed}</p>}
        {order.user_id && order.points_earned > 0 && <p>Puntos por ganar: {order.points_earned}</p>}
        {line}
        <p className="text-center">{business.ticket_footer ?? '¡Gracias por tu compra!'}</p>
        <p className="text-center">Sistema por CR-Systems</p>
      </div>
    </main>
  );
}

import { routeUrl } from '@/lib/geo';
import type { Metadata } from 'next';
import { MapPin, MessageCircle, Phone } from 'lucide-react';
import { QuickStatus } from '@/components/admin/quick-status';
import { requireStaff } from '@/lib/auth';
import { getSettings } from '@/lib/data';
import { createClient } from '@/lib/supabase/server';
import type { Order } from '@/lib/types';
import { formatMXN } from '@/lib/utils';
import { waLink } from '@/lib/whatsapp';

export const metadata: Metadata = { title: 'Reparto' };

export default async function CourierPage() {
  await requireStaff('/admin/reparto');
  const supabase = await createClient();
  const { data } = await supabase.from('orders').select('*').eq('fulfillment', 'delivery').in('status', ['ready', 'out_for_delivery']).order('created_at');
  const orders = (data ?? []) as unknown as Order[];
  const { business } = await getSettings();
  const link = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-rc-200 font-bold text-rc-800';
  return (
    <div className="mx-auto grid w-full max-w-lg gap-4">
      <h1 className="text-3xl font-black">Reparto</h1>
      {orders.length === 0 && <p className="rounded-2xl bg-rc-100 p-5">No hay entregas pendientes.</p>}
      {orders.map((o) => {
        const a = o.address;
        const maps = a?.lat && a.lng ? routeUrl({ lat: a.lat, lng: a.lng }) : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([a?.street, a?.house_number, o.zone_name, business.city].filter(Boolean).join(' '))}`;
        const hasPhone = /^\d{10}$/.test(o.customer_phone) && o.customer_phone !== '0000000000';
        const paid = o.payment_status === 'paid';
        const unpaid = !paid && o.payment_method === 'cash';
        const change = o.payment_method === 'cash' && o.cash_tendered != null && o.cash_tendered > o.total ? o.cash_tendered - o.total : 0;
        return (
          <article key={o.id} className="grid gap-3 rounded-2xl border border-rc-200 bg-white p-4">
            <h2 className="text-lg font-black">{o.code} {o.customer_name}</h2>
            <p>
              <strong>{a ? [a.street, a.house_number && `#${a.house_number}`, a.cross_streets].filter(Boolean).join(' ') : 'Sin dirección'}</strong>
              {o.zone_name && `, ${o.zone_name}`}
              {a?.references && <span className="block text-ink-soft">{a.references}</span>}
            </p>
            <p className={unpaid ? 'text-xl font-black text-red-800' : 'font-bold'}>
              {unpaid ? `Cobrar ${formatMXN(o.total)}${change ? `, cambio ${formatMXN(change)}` : ''}` : paid ? 'Ya está pagado' : 'Transferencia sin confirmar'}
            </p>
            <div className={hasPhone ? 'grid grid-cols-3 gap-2' : 'grid'}>
              <a href={maps} target="_blank" rel="noopener noreferrer" className={link}><MapPin className="size-4" aria-hidden />Mapa</a>
              {hasPhone && (
                <>
                  <a href={`tel:${o.customer_phone}`} className={link}><Phone className="size-4" aria-hidden />Llamar</a>
                  <a href={waLink(o.customer_phone, 'Hola, soy tu repartidor. Voy con tu pedido.')} target="_blank" rel="noopener noreferrer" className={link}><MessageCircle className="size-4" aria-hidden />WhatsApp</a>
                </>
              )}
            </div>
            <QuickStatus orderId={o.id} to={o.status === 'ready' ? 'out_for_delivery' : 'completed'} label={o.status === 'ready' ? 'Salir a entregar' : 'Entregado'} collect={unpaid ? formatMXN(o.total) : undefined} />
          </article>
        );
      })}
    </div>
  );
}

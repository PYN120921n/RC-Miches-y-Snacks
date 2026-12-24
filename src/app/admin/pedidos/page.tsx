import type { Metadata } from 'next';
import Link from 'next/link';
import { QuickStatus } from '@/components/admin/quick-status';
import { controlClass } from '@/components/ui/form';
import { requireStaff } from '@/lib/auth';
import { getSettings } from '@/lib/data';
import { ACTIVE_STATUSES, PAYMENT_METHOD_LABEL, mainAction, statusLabel } from '@/lib/order-status';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import type { Fulfillment, OrderStatus, PaymentMethod, PaymentStatus } from '@/lib/types';
import { formatClock, formatDateTime, formatMXN } from '@/lib/utils';

export const metadata: Metadata = { title: 'Pedidos' };

interface Row {
  id: string;
  code: string;
  customer_name: string;
  customer_phone: string;
  status: OrderStatus;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  fulfillment: Fulfillment;
  total: number;
  scheduled_for: string | null;
  created_at: string;
  zone_name: string | null;
  channel: 'web' | 'pos';
}

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ vista?: string; q?: string }> }) {
  await requireStaff('/admin/pedidos');
  const { vista = 'activos', q = '' } = await searchParams;
  const settings = await getSettings();
  const tz = settings.hours.timezone;
  const supabase = await createClient();

  await createServiceClient().rpc('expire_transfer_orders');
  let query = supabase
    .from('orders')
    .select('id, code, customer_name, customer_phone, status, payment_method, payment_status, fulfillment, total, scheduled_for, created_at, zone_name, channel')
    .order('created_at', { ascending: false })
    .limit(100);
  const history = vista === 'historial' || !!q;
  const review = vista === 'pago' && !history;
  if (review) query = query.eq('payment_status', 'proof_uploaded').neq('status', 'cancelled');
  else if (!history) query = query.in('status', ACTIVE_STATUSES);
  const term = q.replace(/[%,()*\\]/g, '').trim().slice(0, 40);
  if (term) query = query.or(`code.ilike.%${term}%,customer_name.ilike.%${term}%,customer_phone.ilike.%${term}%`);
  const { data } = await query;
  const orders = (data ?? []) as Row[];

  const needsOk = settings.ordering.transfer_requires_confirmation;
  const queue = [...orders].reverse(); // el más antiguo primero
  const groups = history
    ? [{ title: 'Historial', list: orders }]
    : review
    ? [{ title: 'Comprobantes por revisar', list: queue }]
    : [
        { title: 'Nuevos', list: queue.filter((o) => o.status === 'pending' || o.status === 'confirmed') },
        { title: 'En cocina', list: queue.filter((o) => o.status === 'preparing') },
        { title: 'Listos', list: queue.filter((o) => o.status === 'ready' || o.status === 'out_for_delivery') },
      ];

  const card = (o: Row) => {
    const action = mainAction(o, needsOk);
    const paid = o.payment_status === 'paid';
    return (
      <li key={o.id} className="grid gap-2 rounded-2xl border border-rc-200 bg-white p-4">
        <Link href={`/admin/pedidos/${o.id}`} className="grid gap-1">
          <span className="flex justify-between gap-3 text-lg font-black"><span>{o.code} {o.customer_name}</span><span>{formatMXN(o.total)}</span></span>
          <span className="text-sm text-ink-soft">
            {formatClock(o.created_at, tz)}, {o.fulfillment === 'delivery' ? o.zone_name ?? 'envío' : 'recoge'}, {paid ? 'pagado' : PAYMENT_METHOD_LABEL[o.payment_method].toLowerCase()}
            {(history || o.status === 'out_for_delivery') && `, ${statusLabel(o.status, o.fulfillment).toLowerCase()}`}
          </span>
          {o.scheduled_for && <span className="text-sm font-bold">Para {formatDateTime(o.scheduled_for, tz)}</span>}
        </Link>
        {action === 'pay' ? (
          <Link href={`/admin/pedidos/${o.id}`} className="inline-flex min-h-11 items-center justify-center rounded-full bg-sky-100 font-extrabold text-sky-950">Revisar pago</Link>
        ) : (
          action && <QuickStatus orderId={o.id} to={action.to} label={action.label} collect={o.payment_method === 'cash' && !paid ? formatMXN(o.total) : undefined} />
        )}
      </li>
    );
  };

  return (
    <div className="grid gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-black">Pedidos</h1>
        <Link href={history || review ? '/admin/pedidos' : '/admin/pedidos?vista=historial'} className="min-h-11 py-2 font-bold text-rc-700 underline">{history || review ? 'Ver activos' : 'Historial'}</Link>
      </header>
      {history && (
        <form action="/admin/pedidos">
          <input type="search" name="q" defaultValue={q} placeholder="Código, nombre o teléfono" aria-label="Buscar pedidos" className={controlClass} />
        </form>
      )}
      <div className={history || review ? 'grid gap-5' : 'grid items-start gap-5 lg:grid-cols-3'}>
        {groups.map((g) => (
          <section key={g.title} className="grid content-start gap-3">
            <h2 className="font-extrabold">{g.title} ({g.list.length})</h2>
            <ul className="grid gap-3">{g.list.map(card)}</ul>
          </section>
        ))}
      </div>
    </div>
  );
}

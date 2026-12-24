import Link from 'next/link';
import { AcceptingToggle } from '@/components/admin/accepting-toggle';
import { buttonClass } from '@/components/ui/button';
import { requireStaff } from '@/lib/auth';
import { getSettings } from '@/lib/data';
import { zonedParts, zonedToUtc } from '@/lib/schedule';
import { createClient } from '@/lib/supabase/server';
import { formatMXN } from '@/lib/utils';

export default async function AdminHome() {
  const profile = await requireStaff();
  const settings = await getSettings();
  const tz = settings.hours.timezone;
  const t = zonedParts(new Date(), tz);
  const supabase = await createClient();
  const [today, toReview, lowStock] = await Promise.all([
    supabase.from('orders').select('total').eq('status', 'completed').gte('created_at', zonedToUtc(t.year, t.month, t.day, 0, 0, tz).toISOString()),
    supabase.from('orders').select('id', { count: 'exact', head: true }).eq('payment_status', 'proof_uploaded').neq('status', 'cancelled'),
    supabase.from('products').select('id, name, stock_quantity').eq('track_stock', true).eq('is_active', true).lte('stock_quantity', 5).order('stock_quantity').limit(8),
  ]);
  const sales = ((today.data ?? []) as { total: number }[]).reduce((s, r) => s + Number(r.total), 0);
  const low = (lowStock.data ?? []) as { id: string; name: string; stock_quantity: number }[];

  return (
    <div className="mx-auto grid w-full max-w-lg gap-4">
      <h1 className="text-3xl font-black">Resumen</h1>
      <div className="rounded-2xl border border-rc-200 bg-white p-5">
        <p className="font-bold text-ink-soft">Ventas de hoy</p>
        <p className="text-4xl font-black">{formatMXN(sales)}</p>
      </div>
      <div className="rounded-2xl border border-rc-200 bg-white p-5">
        <AcceptingToggle initial={settings.ordering.accepting} canEdit={profile.role === 'admin'} />
      </div>
      <Link href="/admin/pos" className={buttonClass('primary', 'lg')}>Nueva venta</Link>
      {!!toReview.count && <Link href="/admin/pedidos?vista=pago" className={buttonClass('soft', 'lg')}>Revisar comprobantes ({toReview.count})</Link>}
      {low.length > 0 && (
        <ul className="grid gap-1 rounded-2xl bg-amber-50 p-5 text-amber-950">
          {low.map((p) => (
            <li key={p.id} className="flex justify-between"><span>{p.name}</span><strong>{p.stock_quantity === 0 ? 'Agotado' : `Quedan ${p.stock_quantity}`}</strong></li>
          ))}
        </ul>
      )}
    </div>
  );
}

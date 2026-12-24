import type { Metadata } from 'next';
import { CashCounter } from '@/components/admin/cash-counter';
import { requireStaff } from '@/lib/auth';
import { getSettings } from '@/lib/data';
import { createClient } from '@/lib/supabase/server';
import { formatMXN } from '@/lib/utils';

export const metadata: Metadata = { title: 'Corte de caja' };

export default async function CashPage() {
  await requireStaff('/admin/caja');
  const supabase = await createClient();
  const tz = (await getSettings()).hours.timezone;
  const day = (d: string | Date) => new Date(d).toLocaleDateString('en-CA', { timeZone: tz });
  const now = new Date();
  const since = new Date(now.getTime() - 36 * 3600_000).toISOString();
  const { data } = await supabase.from('orders').select('total, completed_at').eq('payment_method', 'cash').eq('status', 'completed').gte('completed_at', since);
  const rows = ((data ?? []) as { total: number; completed_at: string }[]).filter((o) => day(o.completed_at) === day(now));
  const expected = rows.reduce((sum, o) => sum + Number(o.total), 0);
  return (
    <div className="grid max-w-xl gap-5">
      <h1 className="text-3xl font-black">Corte de caja</h1>
      <p className="rounded-2xl bg-rc-100 p-5">
        Efectivo esperado hoy por {rows.length} pedidos: <strong>{formatMXN(expected)}</strong>. Cuenta el dinero y compáralo aquí; si usas fondo de caja, réstalo antes.
      </p>
      <CashCounter expected={expected} />
    </div>
  );
}

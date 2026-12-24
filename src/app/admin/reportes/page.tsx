import type { Metadata } from 'next';
import Link from 'next/link';
import { Download } from 'lucide-react';
import { SubmitButton } from '@/components/ui/submit-button';
import { requireAdmin } from '@/lib/auth';
import { getSettings } from '@/lib/data';
import { PAYMENT_METHOD_LABEL } from '@/lib/order-status';
import { resolveRange } from '@/lib/reports';
import { createClient } from '@/lib/supabase/server';
import type { OrderChannel, OrderStatus, PaymentMethod } from '@/lib/types';
import { cn, formatDate, formatMXN } from '@/lib/utils';

export const metadata: Metadata = { title: 'Reportes' };

interface OrderRow {
  total: number;
  delivery_fee: number;
  discount: number;
  status: OrderStatus;
  payment_method: PaymentMethod;
  channel: OrderChannel;
  fulfillment: 'pickup' | 'delivery';
  created_at: string;
  order_items: { name: string; quantity: number; line_total: number; is_reward: boolean }[] | null;
}

const RANGES = [
  { key: 'hoy', label: 'Hoy' },
  { key: '7d', label: '7 días' },
  { key: '30d', label: '30 días' },
  { key: 'mes', label: 'Este mes' },
];

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ r?: string; from?: string; to?: string }> }) {
  await requireAdmin('/admin/reportes');
  const sp = await searchParams;
  const settings = await getSettings();
  const tz = settings.hours.timezone;
  const range = resolveRange(sp.r, sp.from, sp.to, tz);

  const supabase = await createClient();
  const { data } = await supabase
    .from('orders')
    .select('total, delivery_fee, discount, status, payment_method, channel, fulfillment, created_at, order_items(name, quantity, line_total, is_reward)')
    .gte('created_at', range.fromIso)
    .lt('created_at', range.toIso)
    .limit(5000);
  const orders = (data ?? []) as unknown as OrderRow[];

  const done = orders.filter((o) => o.status === 'completed');
  const cancelled = orders.filter((o) => o.status === 'cancelled').length;
  const open = orders.filter((o) => o.status !== 'completed' && o.status !== 'cancelled');
  const sales = done.reduce((s, o) => s + Number(o.total), 0);
  const avg = done.length ? sales / done.length : 0;

  const by = <K extends string>(pick: (o: OrderRow) => K) => {
    const m = new Map<K, { n: number; total: number }>();
    for (const o of done) {
      const cur = m.get(pick(o)) ?? { n: 0, total: 0 };
      m.set(pick(o), { n: cur.n + 1, total: cur.total + Number(o.total) });
    }
    return [...m.entries()].sort((a, b) => b[1].total - a[1].total);
  };
  const payments = by((o) => o.payment_method);
  const channels = by((o) => (o.channel === 'pos' ? 'Mostrador' : o.fulfillment === 'delivery' ? 'En línea, envío' : 'En línea, recoger'));

  const products = new Map<string, { qty: number; total: number }>();
  for (const o of done) {
    for (const i of o.order_items ?? []) {
      const cur = products.get(i.name) ?? { qty: 0, total: 0 };
      products.set(i.name, { qty: cur.qty + i.quantity, total: cur.total + Number(i.line_total) });
    }
  }
  const top = [...products.entries()].sort((a, b) => b[1].qty - a[1].qty).slice(0, 10);
  const topMax = Math.max(1, ...top.map(([, v]) => v.qty));

  const daily = new Map<string, number>();
  for (const o of done) {
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date(o.created_at));
    daily.set(day, (daily.get(day) ?? 0) + Number(o.total));
  }
  const days = [...daily.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  const dayMax = Math.max(1, ...days.map(([, v]) => v));

  const kpis = [
    { label: 'Ventas', value: formatMXN(sales) },
    { label: 'Pedidos completados', value: String(done.length) },
    { label: 'Ticket promedio', value: formatMXN(avg) },
    { label: 'En proceso', value: String(open.length) },
    { label: 'Cancelados', value: String(cancelled) },
  ];

  return (
    <div className="grid gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black">Reportes</h1>
          <p className="text-ink-soft">Del {formatDate(range.fromIso, tz)} al {formatDate(new Date(new Date(range.toIso).getTime() - 1), tz)}. Las ventas cuentan pedidos completados.</p>
        </div>
        <a href={`/admin/reportes/export?r=${range.key}&from=${range.from}&to=${range.to}`} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-rc-600 px-5 font-extrabold text-white hover:bg-rc-700">
          <Download className="size-4" aria-hidden />
          Descargar CSV
        </a>
      </header>

      <div className="flex flex-wrap items-end gap-3">
        <nav aria-label="Periodo" className="flex flex-wrap gap-2">
          {RANGES.map((r) => (
            <Link key={r.key} href={`/admin/reportes?r=${r.key}`} aria-current={range.key === r.key ? 'page' : undefined} className={cn('inline-flex min-h-11 items-center rounded-full border px-4 font-extrabold', range.key === r.key ? 'border-rc-600 bg-rc-600 text-white' : 'border-rc-200 bg-white text-rc-800 hover:bg-rc-100')}>
              {r.label}
            </Link>
          ))}
        </nav>
        <form action="/admin/reportes" className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="r" value="custom" />
          <label className="grid gap-1 text-sm font-bold">Desde<input type="date" name="from" defaultValue={range.from} required className="min-h-11 rounded-xl border border-rc-200 bg-white px-3" /></label>
          <label className="grid gap-1 text-sm font-bold">Hasta<input type="date" name="to" defaultValue={range.to} required className="min-h-11 rounded-xl border border-rc-200 bg-white px-3" /></label>
          <SubmitButton variant="secondary">Aplicar</SubmitButton>
        </form>
      </div>

      <section aria-label="Indicadores" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {kpis.map((k) => (
          <div key={k.label} className="rounded-3xl border border-rc-200 bg-white p-5">
            <p className="font-bold text-ink-soft">{k.label}</p>
            <p className="text-3xl font-black text-rc-900">{k.value}</p>
          </div>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="diario" className="rounded-3xl border border-rc-200 bg-white p-5">
          <h2 id="diario" className="mb-4 text-xl font-extrabold">Ventas por día</h2>
          {days.length === 0 ? <p className="text-ink-soft">Sin ventas en este periodo.</p> : (
            <ul className="grid gap-2">
              {days.map(([d, v]) => (
                <li key={d} className="grid grid-cols-[6rem_1fr_6rem] items-center gap-3 text-sm">
                  <span className="font-bold text-ink-soft">{formatDate(`${d}T12:00:00Z`, 'UTC')}</span>
                  <span className="h-4 rounded-full bg-rc-100"><span className="block h-4 rounded-full bg-rc-600" style={{ width: `${Math.max(3, (v / dayMax) * 100)}%` }} /></span>
                  <span className="text-right font-extrabold">{formatMXN(v)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="top" className="rounded-3xl border border-rc-200 bg-white p-5">
          <h2 id="top" className="mb-4 text-xl font-extrabold">Lo más vendido</h2>
          {top.length === 0 ? <p className="text-ink-soft">Sin datos todavía.</p> : (
            <ol className="grid gap-2">
              {top.map(([name, v]) => (
                <li key={name} className="grid grid-cols-[1fr_auto] items-center gap-x-3 text-sm">
                  <span className="font-extrabold">{name}</span>
                  <span className="font-bold text-ink-soft">{v.qty} pzas, {formatMXN(v.total)}</span>
                  <span className="col-span-2 h-2 rounded-full bg-rc-100"><span className="block h-2 rounded-full bg-gold-500" style={{ width: `${(v.qty / topMax) * 100}%` }} /></span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section aria-labelledby="pagos" className="rounded-3xl border border-rc-200 bg-white p-5">
          <h2 id="pagos" className="mb-3 text-xl font-extrabold">Por forma de pago</h2>
          <dl className="grid gap-2">
            {payments.map(([k, v]) => (
              <div key={k} className="flex justify-between"><dt>{PAYMENT_METHOD_LABEL[k]} <span className="text-ink-soft">({v.n})</span></dt><dd className="font-extrabold">{formatMXN(v.total)}</dd></div>
            ))}
            {payments.length === 0 && <p className="text-ink-soft">Sin datos.</p>}
          </dl>
        </section>

        <section aria-labelledby="canal" className="rounded-3xl border border-rc-200 bg-white p-5">
          <h2 id="canal" className="mb-3 text-xl font-extrabold">Por canal</h2>
          <dl className="grid gap-2">
            {channels.map(([k, v]) => (
              <div key={k} className="flex justify-between"><dt>{k} <span className="text-ink-soft">({v.n})</span></dt><dd className="font-extrabold">{formatMXN(v.total)}</dd></div>
            ))}
            {channels.length === 0 && <p className="text-ink-soft">Sin datos.</p>}
          </dl>
        </section>
      </div>
    </div>
  );
}

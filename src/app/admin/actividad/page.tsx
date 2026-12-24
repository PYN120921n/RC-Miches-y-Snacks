import type { Metadata } from 'next';
import { requireAdmin } from '@/lib/auth';
import { getSettings } from '@/lib/data';
import { createClient } from '@/lib/supabase/server';
import { formatDateTime } from '@/lib/utils';

export const metadata: Metadata = { title: 'Actividad' };

type Row = { id: number; actor_id: string | null; action: string; table_name: string; old_data: Record<string, unknown> | null; new_data: Record<string, unknown> | null; created_at: string };

const VERB: Record<string, string> = { INSERT: 'creó', UPDATE: 'cambió', DELETE: 'eliminó' };
const THING: Record<string, string> = { orders: 'el pedido', order_items: 'un artículo', products: 'el producto', categories: 'la categoría', delivery_zones: 'la zona', settings: 'la configuración', rewards: 'un premio', profiles: 'la cuenta', option_groups: 'el grupo de opciones', options: 'la opción' };
const FIELD: Record<string, string> = { status: 'estado', payment_status: 'pago', price: 'precio', stock_quantity: 'existencias', name: 'nombre', is_active: 'visible', is_featured: 'destacado', role: 'rol', value: 'ajustes', points_balance: 'puntos', sort_order: 'orden', description: 'descripción', image_path: 'foto' };

export default async function ActivityPage() {
  await requireAdmin('/admin/actividad');
  const supabase = await createClient();
  const tz = (await getSettings()).hours.timezone;
  const { data } = await supabase.from('audit_log').select('*').order('created_at', { ascending: false }).limit(150);
  const rows = (data ?? []) as Row[];
  const ids = [...new Set(rows.map((r) => r.actor_id).filter(Boolean))] as string[];
  const { data: people } = await supabase.from('profiles').select('id, full_name').in('id', ids);
  const names = new Map((people ?? []).map((p: { id: string; full_name: string }): [string, string] => [p.id, p.full_name]));
  const changed = (r: Row) =>
    Object.keys(r.new_data ?? {}).filter((k) => k !== 'updated_at' && JSON.stringify(r.new_data?.[k]) !== JSON.stringify(r.old_data?.[k])).slice(0, 4).map((k) => FIELD[k] ?? k).join(', ');
  return (
    <div className="grid gap-4">
      <h1 className="text-3xl font-black">Actividad</h1>
      <ul className="grid gap-2">
        {rows.map((r) => (
          <li key={r.id} className="rounded-2xl border border-rc-200 bg-white px-4 py-3">
            <p className="font-bold">{names.get(r.actor_id ?? '') ?? 'Sistema'} · {VERB[r.action] ?? r.action} {THING[r.table_name] ?? r.table_name} {String(r.new_data?.code ?? r.new_data?.name ?? r.new_data?.full_name ?? r.old_data?.name ?? '')}</p>
            <p className="text-sm text-ink-soft">
              <time dateTime={r.created_at}>{formatDateTime(r.created_at, tz)}</time>
              {changed(r) && ` · Cambió: ${changed(r)}`}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

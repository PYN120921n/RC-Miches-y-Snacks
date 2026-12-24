import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, MessageCircle } from 'lucide-react';
import { adjustPoints, changeRole } from '@/actions/admin-catalog';
import { ActionForm } from '@/components/ui/action-form';
import { Badge } from '@/components/ui/badge';
import { SelectField, TextField } from '@/components/ui/form';
import { SubmitButton } from '@/components/ui/submit-button';
import { requireStaff } from '@/lib/auth';
import { STATUS_TONE, statusLabel } from '@/lib/order-status';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import type { Fulfillment, LedgerReason, OrderStatus, Profile } from '@/lib/types';
import { formatDateTime, formatMXN, formatPhone, isUuid } from '@/lib/utils';
import { waLink } from '@/lib/whatsapp';

export const metadata: Metadata = { title: 'Cliente' };

const REASON: Record<LedgerReason, string> = { earn: 'Puntos ganados', redeem: 'Canje', welcome: 'Bienvenida', adjust: 'Ajuste', refund: 'Devolución' };

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const staff = await requireStaff(`/admin/clientes/${id}`);
  const supabase = await createClient();
  const [prof, orders, ledger] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', id).maybeSingle(),
    supabase.from('orders').select('id, code, status, fulfillment, total, created_at').eq('user_id', id).order('created_at', { ascending: false }).limit(10),
    supabase.from('loyalty_ledger').select('id, delta, reason, note, created_at').eq('user_id', id).order('created_at', { ascending: false }).limit(20),
  ]);
  const profile = prof.data as Profile | null;
  if (!profile) notFound();

  const isAdmin = staff.role === 'admin';
  let email = '';
  if (isAdmin) {
    const res = await createServiceClient().auth.admin.getUserById(id);
    email = res.data.user?.email ?? '';
  }
  const ords = (orders.data ?? []) as { id: string; code: string; status: OrderStatus; fulfillment: Fulfillment; total: number; created_at: string }[];
  const led = (ledger.data ?? []) as { id: string; delta: number; reason: LedgerReason; note: string | null; created_at: string }[];

  return (
    <div className="grid gap-6">
      <Link href="/admin/clientes" className="inline-flex min-h-11 w-fit items-center gap-2 font-extrabold text-rc-700 hover:underline">
        <ArrowLeft className="size-4" aria-hidden />Volver a clientes
      </Link>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black">{profile.full_name || 'Sin nombre'}</h1>
          <p className="text-ink-soft">{email && `${email} · `}{profile.phone ? formatPhone(profile.phone) : 'Sin teléfono'} · cliente desde {formatDateTime(profile.created_at)}</p>
        </div>
        <div className="flex items-center gap-3">
          {profile.role !== 'customer' && <Badge tone="violet">{profile.role === 'admin' ? 'Administración' : 'Personal'}</Badge>}
          {profile.phone && (
            <a href={waLink(profile.phone)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-emerald-700 px-4 font-extrabold text-white hover:bg-emerald-800"><MessageCircle className="size-4" aria-hidden />WhatsApp</a>
          )}
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section aria-labelledby="puntos" className="grid gap-4 rounded-3xl border border-rc-200 bg-white p-5">
          <h2 id="puntos" className="text-xl font-extrabold">Puntos</h2>
          <p className="text-5xl font-black text-gold-700">{profile.points_balance}</p>
          {isAdmin && (
            <ActionForm action={adjustPoints} className="grid gap-3 rounded-2xl bg-rc-50 p-4" resetOnSuccess>
              <input type="hidden" name="user_id" value={profile.id} />
              <TextField label="Sumar (+) o restar (−) puntos" name="delta" type="number" step="1" required placeholder="Ej. 20 o -10" />
              <TextField label="Motivo (queda en el historial)" name="note" required maxLength={160} placeholder="Ej. Compensación por retraso" />
              <SubmitButton size="sm" pendingText="Aplicando…" className="w-fit">Ajustar puntos</SubmitButton>
            </ActionForm>
          )}
          <ul className="divide-y divide-rc-100">
            {led.map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-3 py-2">
                <span>
                  <span className="block font-bold">{REASON[l.reason]}</span>
                  <span className="text-sm text-ink-soft">{l.note ? `${l.note} · ` : ''}{formatDateTime(l.created_at)}</span>
                </span>
                <span className={l.delta > 0 ? 'font-extrabold text-emerald-800' : 'font-extrabold text-rc-700'}>{l.delta > 0 ? '+' : '−'}{Math.abs(l.delta)}</span>
              </li>
            ))}
          </ul>
        </section>

        <div className="grid gap-6">
          <section aria-labelledby="pedidos" className="rounded-3xl border border-rc-200 bg-white p-5">
            <h2 id="pedidos" className="mb-2 text-xl font-extrabold">Últimos pedidos</h2>
            {ords.length === 0 ? <p className="text-ink-soft">Sin pedidos.</p> : (
              <ul className="divide-y divide-rc-100">
                {ords.map((o) => (
                  <li key={o.id}>
                    <Link href={`/admin/pedidos/${o.id}`} className="flex flex-wrap items-center justify-between gap-2 py-2.5 hover:bg-rc-50">
                      <span className="font-extrabold">{o.code}</span>
                      <span className="flex items-center gap-2"><Badge tone={STATUS_TONE[o.status]}>{statusLabel(o.status, o.fulfillment)}</Badge><span className="font-bold">{formatMXN(o.total)}</span></span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {isAdmin && (
            <section aria-labelledby="rol" className="rounded-3xl border border-rc-200 bg-white p-5">
              <h2 id="rol" className="mb-2 text-xl font-extrabold">Rol</h2>
              <p className="mb-3 text-ink-soft">El personal puede usar el mostrador y gestionar pedidos. Solo la administración cambia productos y configuración.</p>
              <ActionForm action={changeRole} className="grid gap-3">
                <input type="hidden" name="user_id" value={profile.id} />
                <SelectField label="Rol de esta cuenta" name="role" defaultValue={profile.role}>
                  <option value="customer">Cliente</option>
                  <option value="staff">Personal (mostrador y pedidos)</option>
                  <option value="admin">Administración (todo)</option>
                </SelectField>
                <SubmitButton size="sm" pendingText="Guardando…" className="w-fit">Guardar rol</SubmitButton>
              </ActionForm>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

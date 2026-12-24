import { ReorderButton } from '@/components/store/reorder-button';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Crown, Download, LogOut } from 'lucide-react';
import { signOut } from '@/actions/auth';
import { deleteAccount, updateProfile } from '@/actions/account';
import { ActionForm } from '@/components/ui/action-form';
import { Badge } from '@/components/ui/badge';
import { Button, ButtonLink } from '@/components/ui/button';
import { CheckField, TextField } from '@/components/ui/form';
import { SubmitButton } from '@/components/ui/submit-button';
import { getProfile, getUser } from '@/lib/auth';
import { getSettings } from '@/lib/data';
import { STATUS_TONE, statusLabel } from '@/lib/order-status';
import { createClient } from '@/lib/supabase/server';
import type { Fulfillment, LedgerReason, OrderStatus } from '@/lib/types';
import { formatDate, formatMXN } from '@/lib/utils';

export const metadata: Metadata = { title: 'Mi cuenta', robots: { index: false } };

const REASON: Record<LedgerReason, string> = {
  earn: 'Puntos ganados',
  redeem: 'Canje de premio',
  welcome: 'Bono de bienvenida',
  adjust: 'Ajuste',
  refund: 'Puntos devueltos',
};

interface OrderRow {
  code: string;
  status: OrderStatus;
  fulfillment: Fulfillment;
  total: number;
  created_at: string;
  tracking_token: string;
}
interface LedgerRow {
  id: string;
  delta: number;
  reason: LedgerReason;
  note: string | null;
  created_at: string;
}

export default async function AccountPage() {
  const [user, profile] = await Promise.all([getUser(), getProfile()]);
  if (!user || !profile) redirect('/login?next=/cuenta');

  const supabase = await createClient();
  const [settings, ordersRes, ledgerRes] = await Promise.all([
    getSettings(),
    supabase.from('orders').select('code, status, fulfillment, total, created_at, tracking_token').eq('user_id', user.id).order('created_at', { ascending: false }).limit(15),
    supabase.from('loyalty_ledger').select('id, delta, reason, note, created_at').eq('user_id', user.id).order('created_at', { ascending: false }).limit(15),
  ]);
  const orders = (ordersRes.data ?? []) as OrderRow[];
  const ledger = (ledgerRes.data ?? []) as LedgerRow[];
  const { loyalty, hours } = settings;
  const isStaff = profile.role === 'staff' || profile.role === 'admin';
  const first = profile.full_name.split(' ')[0] || 'bienvenida';

  return (
    <div className="mx-auto grid w-full max-w-4xl gap-10 px-4 py-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4">
          <div>
          <h1 className="text-4xl font-black">Hola, {first}</h1>
          <p className="text-ink-soft">{user.email}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {isStaff && <ButtonLink href="/admin" variant="soft">Ir al panel</ButtonLink>}
          <form action={signOut}>
            <Button type="submit" variant="secondary">
              <LogOut className="size-4" aria-hidden />
              Cerrar sesión
            </Button>
          </form>
        </div>
      </header>

      {loyalty.enabled && (
        <section aria-labelledby="puntos" className="grid gap-4 rounded-3xl bg-rc-900 p-6 text-white sm:grid-cols-[1fr_auto] sm:items-center">
          <div className="flex items-center gap-4">
            <Crown className="size-12 shrink-0 text-gold-300" aria-hidden />
            <div>
              <h2 id="puntos" className="text-base font-bold text-rc-200">{loyalty.program_name}</h2>
              <p className="text-5xl font-black leading-none text-white">
                {profile.points_balance} <span className="text-2xl font-extrabold">puntos</span>
              </p>
            </div>
          </div>
          <ButtonLink href="/recompensas" size="lg" className="bg-white! text-rc-900! hover:bg-rc-100! active:bg-rc-200!">
            Canjear premios
          </ButtonLink>
        </section>
      )}

      <section aria-labelledby="pedidos" className="grid gap-3">
        <h2 id="pedidos" className="text-2xl font-extrabold">Mis pedidos</h2>
        {orders.length === 0 ? (
          <p className="rounded-2xl bg-white p-5 text-ink-soft">Todavía no tienes pedidos. <Link href="/menu" className="font-bold text-rc-700 underline">Ver el menú</Link></p>
        ) : (
          <ul className="divide-y divide-rc-100 rounded-3xl border border-rc-200 bg-white">
            {orders.map((o) => (
              <li key={o.code}>
                <Link href={`/pedido/${o.code}?t=${o.tracking_token}`} className="flex min-h-16 flex-wrap items-center justify-between gap-3 px-5 py-3 hover:bg-rc-50">
                  <span>
                    <span className="block text-lg font-extrabold">{o.code}</span>
                    <span className="text-sm text-ink-soft">{formatDate(o.created_at, hours.timezone)}</span>
                  </span>
                  <span className="flex items-center gap-3">
                    <Badge tone={STATUS_TONE[o.status]}>{statusLabel(o.status, o.fulfillment)}</Badge>
                    <span className="font-extrabold">{formatMXN(o.total)}</span>
                  </span>
                </Link>
                {o.status === 'completed' && <div className="px-5 pb-3"><ReorderButton code={o.code} /></div>}
              </li>
            ))}
          </ul>
        )}
      </section>

      {loyalty.enabled && (
        <section aria-labelledby="historial-puntos" className="grid gap-3">
          <h2 id="historial-puntos" className="text-2xl font-extrabold">Movimientos de puntos</h2>
          {ledger.length === 0 ? (
            <p className="rounded-2xl bg-white p-5 text-ink-soft">Aún no hay movimientos.</p>
          ) : (
            <ul className="divide-y divide-rc-100 rounded-3xl border border-rc-200 bg-white">
              {ledger.map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <span>
                    <span className="block font-bold">{REASON[l.reason]}</span>
                    <span className="text-sm text-ink-soft">{l.note ? `${l.note} · ` : ''}{formatDate(l.created_at, hours.timezone)}</span>
                  </span>
                  <span className={l.delta > 0 ? 'text-lg font-extrabold text-emerald-800' : 'text-lg font-extrabold text-rc-700'}>
                    {l.delta > 0 ? '+' : '−'}{Math.abs(l.delta)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section aria-labelledby="perfil" className="grid gap-4 rounded-3xl border border-rc-200 bg-white p-6">
        <h2 id="perfil" className="text-2xl font-extrabold">Mis datos</h2>
        <ActionForm action={updateProfile} className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Nombre" name="name" defaultValue={profile.full_name} required autoComplete="name" maxLength={80} />
            <TextField label="WhatsApp" name="phone" type="tel" inputMode="tel" defaultValue={profile.phone ?? ''} required autoComplete="tel-national" hint="10 dígitos" />
          </div>
          <CheckField name="marketing" defaultChecked={profile.marketing_opt_in} label="Quiero recibir promociones y novedades por WhatsApp (opcional)." />
          <SubmitButton pendingText="Guardando…" className="w-fit">Guardar cambios</SubmitButton>
        </ActionForm>
        <Link href="/restablecer" className="w-fit font-bold text-rc-700 underline">Cambiar contraseña</Link>
      </section>

      <section aria-labelledby="privacidad" className="grid gap-4 rounded-3xl border border-rc-200 bg-white p-6">
        <h2 id="privacidad" className="text-2xl font-extrabold">Tu privacidad</h2>
        <p className="text-ink-soft">
          Tienes derecho a conocer, corregir y eliminar tus datos personales (derechos ARCO). Consulta el <Link href="/privacidad" className="font-bold text-rc-700 underline">Aviso de privacidad</Link>.
        </p>
        <a href="/cuenta/datos" className="inline-flex min-h-11 w-fit items-center gap-2 rounded-full border border-rc-200 px-5 font-extrabold text-rc-800 hover:bg-rc-100">
          <Download className="size-4" aria-hidden />
          Descargar mis datos
        </a>
        <details className="rounded-2xl border border-red-200 p-4">
          <summary className="min-h-11 cursor-pointer py-2 font-extrabold text-red-800">Eliminar mi cuenta</summary>
          <ActionForm action={deleteAccount} className="mt-3 grid gap-3">
            <p className="text-sm text-ink-soft">Se borrarán tu cuenta y tus puntos. Esta acción no se puede deshacer. Escribe <strong>ELIMINAR</strong> para confirmar.</p>
            <TextField label="Confirmación" name="confirm" autoComplete="off" required />
            <SubmitButton variant="danger" pendingText="Eliminando…" className="w-fit">Eliminar mi cuenta</SubmitButton>
          </ActionForm>
        </details>
      </section>
    </div>
  );
}

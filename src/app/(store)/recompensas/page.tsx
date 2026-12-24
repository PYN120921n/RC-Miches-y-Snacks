import type { Metadata } from 'next';
import { Crown, Gift, ShoppingBag } from 'lucide-react';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ProductGrid } from '@/components/store/product-grid';
import { getProfile } from '@/lib/auth';
import { getMenu, getSettings } from '@/lib/data';
import { formatMXN } from '@/lib/utils';

export const metadata: Metadata = { title: 'Puntos y premios' };

export default async function RewardsPage() {
  const [settings, { categories, products }, profile] = await Promise.all([getSettings(), getMenu(), getProfile()]);
  const { loyalty } = settings;
  const rewards = products.filter((p) => p.reward_points != null).sort((a, b) => (a.reward_points ?? 0) - (b.reward_points ?? 0));

  if (!loyalty.enabled) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-12">
        <EmptyState emoji="🎁" title="El programa de puntos no está activo por ahora">
          <ButtonLink href="/menu" className="mt-4">Ver el menú</ButtonLink>
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8">
      <div className="grid gap-8">
        <header className="grid gap-3">
          <h1 className="text-4xl font-black">{loyalty.program_name}</h1>
          <p className="max-w-2xl text-lg text-ink-soft">Cada pedido suma puntos y los puntos se cambian por antojos del menú.</p>
        </header>

        <section aria-label="Cómo funciona" className="grid gap-4 md:grid-cols-3">
          <div className="flex gap-3 rounded-3xl bg-rc-100 p-5">
            <ShoppingBag className="mt-1 size-6 shrink-0 text-rc-600" aria-hidden />
            <p><strong>Compra.</strong> Ganas 1 punto por cada {formatMXN(loyalty.pesos_per_point)} de tus productos.</p>
          </div>
          <div className="flex gap-3 rounded-3xl bg-rc-100 p-5">
            <Crown className="mt-1 size-6 shrink-0 text-rc-600" aria-hidden />
            <p><strong>Acumula.</strong> Los puntos se abonan cuando tu pedido se completa.{loyalty.welcome_points > 0 && ` Te regalamos ${loyalty.welcome_points} al registrarte.`}</p>
          </div>
          <div className="flex gap-3 rounded-3xl bg-rc-100 p-5">
            <Gift className="mt-1 size-6 shrink-0 text-rc-600" aria-hidden />
            <p><strong>Canjea.</strong> Elige un premio, agrégalo al carrito y listo. Hasta {loyalty.max_rewards_per_order} premios por pedido.</p>
          </div>
        </section>

        <section aria-labelledby="premios" className="grid gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="premios" className="text-3xl font-extrabold">Premios disponibles</h2>
            {profile ? (
              <p className="rounded-full bg-rc-900 px-5 py-2 text-lg font-extrabold text-white">Tienes {profile.points_balance} puntos</p>
            ) : (
              <div className="flex gap-2">
                <ButtonLink href="/login?next=/recompensas" variant="secondary">Iniciar sesión</ButtonLink>
                <ButtonLink href="/registro?next=/recompensas">Crear cuenta</ButtonLink>
              </div>
            )}
          </div>
          {rewards.length === 0 ? (
            <EmptyState emoji="🎁" title="Pronto habrá premios aquí">
              <p>Estamos preparando las recompensas. Mientras tanto, ve acumulando puntos.</p>
            </EmptyState>
          ) : (
            <ProductGrid products={rewards} categories={categories} canRedeem={!!profile} pointsBalance={profile?.points_balance ?? 0} mode="rewards" />
          )}
        </section>
      </div>
    </div>
  );
}

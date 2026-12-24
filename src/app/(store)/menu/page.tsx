import type { Metadata } from 'next';
import { MenuBrowser } from '@/components/store/menu-browser';
import { getProfile } from '@/lib/auth';
import { getMenu, getSettings } from '@/lib/data';
import { getStoreStatus } from '@/lib/schedule';

export const metadata: Metadata = {
  title: 'Menú',
  description: 'Micheladas, Sabritas preparadas, frutas con chamoy, charritos y gomitas. Elige y pide en línea.',
};

export default async function MenuPage() {
  const [settings, { categories, products }, profile] = await Promise.all([getSettings(), getMenu(), getProfile()]);
  const status = getStoreStatus(settings);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-8">
      <div className="mb-6 grid gap-2">
        <h1 className="text-4xl font-black">Menú</h1>
        <p className="text-lg text-ink-soft">Elige tus antojos, personalízalos y pide para recoger o a domicilio.</p>
        {!status.open && (
          <p role="status" className="w-fit rounded-2xl bg-amber-50 px-4 py-3 font-bold text-amber-900">
            {status.text}. Puedes armar tu pedido y programarlo para después.
          </p>
        )}
      </div>
      <MenuBrowser categories={categories} products={products} canRedeem={!!profile && settings.loyalty.enabled} pointsBalance={profile?.points_balance ?? 0} />
    </div>
  );
}

import type { Metadata } from 'next';
import { CheckoutForm } from '@/components/store/checkout-form';
import { getProfile, getUser } from '@/lib/auth';
import { getSettings, getZones } from '@/lib/data';
import { publicSettings } from '@/lib/settings';

export const metadata: Metadata = { title: 'Finalizar pedido', robots: { index: false } };

export default async function CheckoutPage() {
  const [settings, zones, user, profile] = await Promise.all([getSettings(), getZones(), getUser(), getProfile()]);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8">
      <h1 className="mb-6 text-4xl font-black">Finalizar pedido</h1>
      <CheckoutForm
        settings={publicSettings(settings)}
        zones={zones}
        user={
          user && profile
            ? {
                name: profile.full_name,
                phone: profile.phone ?? '',
                email: user.email ?? '',
                pointsBalance: profile.points_balance,
                address: profile.default_address,
              }
            : null
        }
      />
    </div>
  );
}

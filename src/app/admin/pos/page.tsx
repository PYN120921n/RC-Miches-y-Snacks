import type { Metadata } from 'next';
import { PosTerminal } from '@/components/admin/pos-terminal';
import { requireStaff } from '@/lib/auth';
import { getMenu, getSettings } from '@/lib/data';

export const metadata: Metadata = { title: 'Mostrador' };

export default async function PosPage() {
  await requireStaff('/admin/pos');
  const [{ categories, products }, settings] = await Promise.all([getMenu(), getSettings()]);
  return (
    <div className="grid gap-6">
      <header>
        <h1 className="text-3xl font-black">Mostrador</h1>
      </header>
      <PosTerminal categories={categories} products={products} loyaltyEnabled={settings.loyalty.enabled} />
    </div>
  );
}

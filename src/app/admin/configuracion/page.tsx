import type { Metadata } from 'next';
import { SettingsSection } from '@/components/admin/settings-form';
import { SECTIONS } from '@/components/admin/settings-sections';
import { requireAdmin } from '@/lib/auth';
import { getSettings } from '@/lib/data';

export const metadata: Metadata = { title: 'Configuración' };

export default async function SettingsPage() {
  await requireAdmin('/admin/configuracion');
  const settings = await getSettings();
  return (
    <div className="grid gap-6">
      <header>
        <h1 className="text-3xl font-black">Configuración</h1>
      </header>
      <nav aria-label="Secciones" className="flex flex-wrap gap-2">
        {SECTIONS.map((s) => (
          <a key={s.id} href={`#${s.id}`} className="inline-flex min-h-11 items-center rounded-full border border-rc-200 bg-white px-4 font-extrabold text-rc-800 hover:bg-rc-100">
            {s.title}
          </a>
        ))}
      </nav>
      <div className="grid gap-6">
        {SECTIONS.map((s) => (
          <SettingsSection key={s.id} section={s} initial={settings[s.key] as unknown as Record<string, unknown>} />
        ))}
      </div>
    </div>
  );
}

import type { Metadata } from 'next';
import { deleteZone, saveZone } from '@/actions/admin-catalog';
import { ActionForm } from '@/components/ui/action-form';
import { ConfirmSubmitButton } from '@/components/ui/confirm-submit-button';
import { CheckField, TextField, Toggle } from '@/components/ui/form';
import { SubmitButton } from '@/components/ui/submit-button';
import { requireAdmin } from '@/lib/auth';
import { getSettings } from '@/lib/data';
import { DAY_NAMES, daysSentence } from '@/lib/schedule';
import { createClient } from '@/lib/supabase/server';
import type { DeliveryZone } from '@/lib/types';

export const metadata: Metadata = { title: 'Zonas de envío' };

function ZoneFields({ z }: { z?: DeliveryZone }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <TextField label="Nombre" name="name" defaultValue={z?.name} required maxLength={60} wrapperClassName="lg:col-span-2" />
        <TextField label="Costo de envío ($)" name="fee" type="number" min="0" step="0.5" defaultValue={z?.fee ?? 0} />
        <TextField label="Pedido mínimo ($)" name="min_order" type="number" min="0" step="1" defaultValue={z?.min_order ?? 0} />
        <TextField label="Tiempo aprox. (min)" name="eta_minutes" type="number" min="5" step="5" defaultValue={z?.eta_minutes ?? 45} />
      </div>
      <fieldset className="grid gap-2">
        <legend className="text-sm font-bold">Días de entrega de esta zona</legend>
        <div className="flex flex-wrap gap-x-5 gap-y-1">
          {[1, 2, 3, 4, 5, 6, 0].map((d) => (
            <CheckField key={d} name="days" value={String(d)} defaultChecked={z?.days.includes(d)} label={DAY_NAMES[d]} className="min-h-11 items-center" />
          ))}
        </div>
        <p className="text-sm text-ink-soft">Si no marcas ninguno, se usan los días generales de Configuración.</p>
      </fieldset>
    </>
  );
}

export default async function ZonesPage() {
  await requireAdmin('/admin/zonas');
  const [settings, supabase] = await Promise.all([getSettings(), createClient()]);
  const { data } = await supabase.from('delivery_zones').select('*').order('sort_order').order('name');
  const zones = ((data ?? []) as (Omit<DeliveryZone, 'days'> & { days: number[] | null })[]).map((z) => ({ ...z, days: z.days ?? [] }));

  return (
    <div className="grid gap-6">
      <header>
        <h1 className="text-3xl font-black">Zonas de envío</h1>
        <p className="max-w-2xl text-ink-soft">
          Las localidades a las que entregas, con su costo. Días generales de entrega: <strong>{daysSentence(settings.fulfillment.delivery.days)}</strong> (se cambian en Configuración).
        </p>
      </header>

      <section aria-labelledby="nueva" className="rounded-3xl border-2 border-dashed border-rc-300 bg-white p-5">
        <h2 id="nueva" className="mb-4 text-xl font-extrabold">Nueva zona</h2>
        <ActionForm action={saveZone} className="grid gap-4" resetOnSuccess>
          <ZoneFields />
          <Toggle name="is_active" defaultChecked label="Activa" />
          <SubmitButton pendingText="Guardando…" className="w-fit">Crear zona</SubmitButton>
        </ActionForm>
      </section>

      <ul className="grid gap-3">
        {zones.map((z) => (
          <li key={z.id} className="rounded-3xl border border-rc-200 bg-white p-5">
            <details>
            <summary className="min-h-11 cursor-pointer py-2 text-lg font-extrabold">{z.name}</summary>
            <ActionForm action={saveZone} className="grid gap-4">
              <input type="hidden" name="id" value={z.id} />
              <input type="hidden" name="sort_order" value={z.sort_order} />
              <ZoneFields z={z} />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Toggle name="is_active" defaultChecked={z.is_active} label="Activa" />
                <SubmitButton size="sm" pendingText="Guardando…">Guardar</SubmitButton>
              </div>
            </ActionForm>
            <ActionForm action={deleteZone} className="mt-3 border-t border-rc-100 pt-3">
              <input type="hidden" name="id" value={z.id} />
              <ConfirmSubmitButton variant="ghost" size="sm" className="text-red-800 hover:bg-red-50" message="¿Eliminar esta zona de envío?" pendingText="Eliminando…">Eliminar zona</ConfirmSubmitButton>
            </ActionForm>
          </details>
          </li>
        ))}
      </ul>
    </div>
  );
}

'use client';

import { useState, useTransition } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { saveOptionGroup } from '@/actions/admin-catalog';
import { Button } from '@/components/ui/button';
import { controlClass } from '@/components/ui/form';
import { useToast } from '@/components/ui/toast';

export interface OptionDraft {
  id: string | null;
  name: string;
  price_delta: string;
  is_default: boolean;
  is_active: boolean;
}
export interface GroupDraft {
  id: string | null;
  name: string;
  description: string;
  min_select: number;
  max_select: number;
  sort_order: number;
  options: OptionDraft[];
}

export const EMPTY_GROUP: GroupDraft = {
  id: null,
  name: '',
  description: '',
  min_select: 0,
  max_select: 1,
  sort_order: 0,
  options: [{ id: null, name: '', price_delta: '0', is_default: false, is_active: true }],
};

export function OptionGroupEditor({ initial, resetAfterSave }: { initial: GroupDraft; resetAfterSave?: boolean }) {
  const [g, setG] = useState<GroupDraft>(initial);
  const [pending, startTransition] = useTransition();
  const { toast } = useToast();

  const setOpt = (i: number, patch: Partial<OptionDraft>) => setG((s) => ({ ...s, options: s.options.map((o, n) => (n === i ? { ...o, ...patch } : o)) }));

  function save() {
    startTransition(async () => {
      const res = await saveOptionGroup({
        id: g.id,
        name: g.name,
        description: g.description,
        min_select: g.min_select,
        max_select: g.max_select,
        sort_order: g.sort_order,
        options: g.options.map((o) => ({
          id: o.id,
          name: o.name,
          price_delta: Number(o.price_delta.replace(',', '.')) || 0,
          is_default: o.is_default,
          is_active: o.is_active,
        })),
      });
      toast(res.message ?? (res.ok ? 'Guardado.' : 'No se pudo guardar.'), res.ok ? 'success' : 'error');
      if (res.ok && resetAfterSave) setG(EMPTY_GROUP);
    });
  }

  const uid = g.id ?? 'nuevo';
  return (
    <div className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1.5 text-sm font-bold" htmlFor={`n-${uid}`}>
          Nombre (lo ve el cliente)
          <input id={`n-${uid}`} value={g.name} onChange={(e) => setG({ ...g, name: e.target.value })} maxLength={60} placeholder="Ej. Tamaño" className={controlClass} />
        </label>
        <label className="grid gap-1.5 text-sm font-bold" htmlFor={`d-${uid}`}>
          Indicación (opcional)
          <input id={`d-${uid}`} value={g.description} onChange={(e) => setG({ ...g, description: e.target.value })} maxLength={160} className={controlClass} />
        </label>
      </div>
      <div className="grid grid-cols-3 gap-4">
        <label className="grid gap-1.5 text-sm font-bold" htmlFor={`min-${uid}`}>
          Mínimo a elegir
          <input id={`min-${uid}`} type="number" min={0} max={20} value={g.min_select} onChange={(e) => setG({ ...g, min_select: Number(e.target.value) })} className={controlClass} />
        </label>
        <label className="grid gap-1.5 text-sm font-bold" htmlFor={`max-${uid}`}>
          Máximo a elegir
          <input id={`max-${uid}`} type="number" min={1} max={20} value={g.max_select} onChange={(e) => setG({ ...g, max_select: Number(e.target.value) })} className={controlClass} />
        </label>
        <label className="grid gap-1.5 text-sm font-bold" htmlFor={`o-${uid}`}>
          Orden
          <input id={`o-${uid}`} type="number" value={g.sort_order} onChange={(e) => setG({ ...g, sort_order: Number(e.target.value) })} className={controlClass} />
        </label>
      </div>
      <p className="-mt-2 text-sm text-ink-soft">Mínimo 1 y máximo 1 = el cliente debe elegir una opción. Mínimo 0 = opcional.</p>

      <fieldset className="grid gap-2">
        <legend className="mb-1 font-extrabold">Opciones</legend>
        {g.options.map((o, i) => (
          <div key={o.id ?? `new-${i}`} className="grid items-end gap-2 rounded-2xl border border-rc-200 p-3 sm:grid-cols-[1fr_8rem_auto_auto_auto]">
            <label className="grid gap-1 text-sm font-bold">
              Nombre
              <input value={o.name} onChange={(e) => setOpt(i, { name: e.target.value })} maxLength={60} className={controlClass} />
            </label>
            <label className="grid gap-1 text-sm font-bold">
              Precio extra
              <input inputMode="decimal" value={o.price_delta} onChange={(e) => setOpt(i, { price_delta: e.target.value })} className={controlClass} />
            </label>
            <label className="flex min-h-11 items-center gap-2 text-sm font-bold">
              <input type="checkbox" checked={o.is_default} onChange={(e) => setOpt(i, { is_default: e.target.checked })} className="size-5 accent-rc-600" />
              Marcada
            </label>
            <label className="flex min-h-11 items-center gap-2 text-sm font-bold">
              <input type="checkbox" checked={o.is_active} onChange={(e) => setOpt(i, { is_active: e.target.checked })} className="size-5 accent-rc-600" />
              Activa
            </label>
            <button type="button" aria-label={`Quitar la opción ${o.name || i + 1}`} disabled={g.options.length === 1} onClick={() => setG((s) => ({ ...s, options: s.options.filter((_, n) => n !== i) }))} className="grid size-11 place-items-center rounded-full text-red-800 hover:bg-red-50 disabled:opacity-40">
              <Trash2 className="size-4" aria-hidden />
            </button>
          </div>
        ))}
        <Button variant="soft" size="sm" className="w-fit" onClick={() => setG((s) => ({ ...s, options: [...s.options, { id: null, name: '', price_delta: '0', is_default: false, is_active: true }] }))}>
          <Plus className="size-4" aria-hidden />
          Agregar opción
        </Button>
      </fieldset>

      <Button loading={pending} onClick={save} className="w-fit">Guardar grupo</Button>
    </div>
  );
}

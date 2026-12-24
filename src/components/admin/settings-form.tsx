'use client';

import { confirmar } from '@/components/ui/confirm';
import { ChevronDown } from 'lucide-react';
import { useEffect, useState, useTransition } from 'react';
import { Plus, X } from 'lucide-react';
import { saveSetting } from '@/actions/admin-settings';
import { Button } from '@/components/ui/button';
import { controlClass, Toggle } from '@/components/ui/form';
import { useToast } from '@/components/ui/toast';
import { DAY_NAMES } from '@/lib/schedule';
import { cn } from '@/lib/utils';
import type { FieldDef, SectionDef } from './settings-sections';

type Obj = Record<string, unknown>;

function getPath(obj: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, k) => (acc && typeof acc === 'object' ? (acc as Obj)[k] : undefined), obj);
}
function setPath(obj: Obj, keys: string[], value: unknown): Obj {
  const [head, ...rest] = keys;
  return { ...obj, [head]: rest.length === 0 ? value : setPath(((obj[head] ?? {}) as Obj), rest, value) };
}

function WeeklyField({ value, onChange }: { value: Record<string, { open: boolean; from: string; to: string }>; onChange: (v: Record<string, { open: boolean; from: string; to: string }>) => void }) {
  return (
    <div className="grid gap-2">
      {[1, 2, 3, 4, 5, 6, 0].map((d) => {
        const day = value[String(d)] ?? { open: false, from: '12:00', to: '20:00' };
        const patch = (p: Partial<typeof day>) => onChange({ ...value, [String(d)]: { ...day, ...p } });
        return (
          <div key={d} className="grid items-center gap-3 rounded-2xl border border-rc-200 p-3 sm:grid-cols-[9rem_1fr_auto_1fr]">
            <Toggle checked={day.open} onChange={(e) => patch({ open: e.target.checked })} label={DAY_NAMES[d]} />
            <input type="time" aria-label={`${DAY_NAMES[d]}: abre`} value={day.from} disabled={!day.open} onChange={(e) => patch({ from: e.target.value })} className={controlClass} />
            <span className="text-center text-ink-soft" aria-hidden>a</span>
            <input type="time" aria-label={`${DAY_NAMES[d]}: cierra`} value={day.to} disabled={!day.open} onChange={(e) => patch({ to: e.target.value })} className={controlClass} />
          </div>
        );
      })}
    </div>
  );
}

function DatesField({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [draft, setDraft] = useState('');
  return (
    <div className="grid gap-3">
      <div className="flex gap-2">
        <input type="date" aria-label="Fecha de descanso" value={draft} onChange={(e) => setDraft(e.target.value)} className={cn(controlClass, 'max-w-56')} />
        <Button variant="soft" disabled={!draft || value.includes(draft)} onClick={() => { onChange([...value, draft].sort()); setDraft(''); }}>
          <Plus className="size-4" aria-hidden />
          Agregar
        </Button>
      </div>
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {value.map((d) => (
            <li key={d} className="inline-flex items-center gap-1 rounded-full bg-rc-100 py-1 pl-4 pr-1 font-bold text-rc-900">
              {d}
              <button type="button" aria-label={`Quitar ${d}`} onClick={() => onChange(value.filter((x) => x !== d))} className="grid size-9 place-items-center rounded-full hover:bg-rc-200">
                <X className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Field({ def, value, onChange }: { def: FieldDef; value: unknown; onChange: (v: unknown) => void }) {
  const id = `f-${def.path.replace(/\./g, '-')}`;
  const help = def.help ? <p className="text-sm text-ink-soft">{def.help}</p> : null;

  if (def.type === 'toggle') {
    return (
      <div className={cn('grid gap-1', def.wide && 'sm:col-span-2')}>
        <Toggle checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} label={def.label} description={def.help} />
      </div>
    );
  }
  return (
    <div className={cn('grid content-start gap-1.5', def.wide && 'sm:col-span-2')}>
      {def.type === 'weekly' || def.type === 'dates' || def.type === 'weekdays' ? (
        <p className="text-sm font-bold text-rc-900" id={`${id}-l`}>{def.label}</p>
      ) : (
        <label htmlFor={id} className="text-sm font-bold text-rc-900">{def.label}</label>
      )}
      {def.type === 'weekly' && <WeeklyField value={value as Record<string, { open: boolean; from: string; to: string }>} onChange={onChange} />}
      {def.type === 'dates' && <DatesField value={(value as string[]) ?? []} onChange={onChange} />}
      {def.type === 'weekdays' && (
        <div role="group" aria-labelledby={`${id}-l`} className="flex flex-wrap gap-x-5">
          {[1, 2, 3, 4, 5, 6, 0].map((d) => {
            const list = (value as number[]) ?? [];
            return (
              <label key={d} className="flex min-h-11 cursor-pointer items-center gap-2 font-bold">
                <input type="checkbox" checked={list.includes(d)} onChange={(e) => onChange(e.target.checked ? [...list, d] : list.filter((x) => x !== d))} className="size-5 accent-rc-600" />
                {DAY_NAMES[d]}
              </label>
            );
          })}
        </div>
      )}
      {def.type === 'select' && (
        <select id={id} value={String(value ?? '')} onChange={(e) => onChange(e.target.value)} className={controlClass}>
          {def.options?.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      )}
      {def.type === 'textarea' && <textarea id={id} value={String(value ?? '')} maxLength={def.maxLength} rows={3} onChange={(e) => onChange(e.target.value)} className={cn(controlClass, 'resize-y')} />}
      {(def.type === 'text' || def.type === 'tel' || def.type === 'url' || def.type === 'email') && (
        <input id={id} type={def.type} inputMode={def.type === 'tel' ? 'tel' : undefined} value={String(value ?? '')} maxLength={def.maxLength} placeholder={def.placeholder} onChange={(e) => onChange(e.target.value)} className={controlClass} />
      )}
      {def.type === 'number' && (
        <input id={id} type="number" min={def.min} max={def.max} step={def.step ?? 1} value={String(value ?? 0)} onChange={(e) => onChange(e.target.value === '' ? 0 : Number(e.target.value))} className={controlClass} />
      )}
      {def.type === 'time' && <input id={id} type="time" value={String(value ?? '')} onChange={(e) => onChange(e.target.value)} className={controlClass} />}
      {help}
    </div>
  );
}

export function SettingsSection({ section, initial }: { section: SectionDef; initial: Obj }) {
  const [state, setState] = useState<Obj>(initial);
  const [pending, startTransition] = useTransition();
  const { toast } = useToast();
  const [saved, setSaved] = useState<Obj>(initial);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const sync = () => { if (window.location.hash === `#${section.id}`) setOpen(true); };
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, [section.id]);
  const dirty = JSON.stringify(state) !== JSON.stringify(saved);
  useEffect(() => {
    if (!dirty) return;
    const guard = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || a.target === '_blank' || a.getAttribute('href')!.startsWith('#')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      void confirmar({ title: 'Tienes cambios sin guardar', detail: `¿Salir sin guardar “${section.title}”?`, ok: 'Salir sin guardar', danger: true })
        .then((yes) => yes && window.location.assign(a.href));
    };
    window.addEventListener('click', guard, true);
    return () => window.removeEventListener('click', guard, true);
  }, [dirty, section.title]);

  return (
    <details id={section.id} open={open} onToggle={(e) => setOpen(e.currentTarget.open)} className="group scroll-mt-6 rounded-3xl border border-rc-200 bg-white">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-5">
        <span>
          <span role="heading" aria-level={2} className="block text-xl font-extrabold text-rc-900">{section.title}</span>
          <span className="block text-ink-soft">{section.description}</span>
          {dirty && <span className="block font-bold text-red-800">Sin guardar</span>}
        </span>
        <ChevronDown className="size-5 shrink-0 group-open:rotate-180" aria-hidden />
      </summary>
      <div className="grid gap-5 px-5 pb-5">
      <div className="grid gap-5 sm:grid-cols-2">
        {section.fields.map((f) => (
          <Field key={f.path} def={f} value={getPath(state, f.path)} onChange={(v) => setState((s) => setPath(s, f.path.split('.'), v))} />
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
      {dirty && <p className="w-full font-bold text-red-800">Hay cambios sin guardar.</p>}
      <Button
        loading={pending}
        disabled={!dirty}
        onClick={() =>
          startTransition(async () => {
            const res = await saveSetting(section.key, state);
            if (res.ok) setSaved(state);
            toast(res.message ?? (res.ok ? 'Guardado.' : 'No se pudo guardar.'), res.ok ? 'success' : 'error');
          })
        }
      >
        Guardar {section.title.toLowerCase()}
      </Button>
      {dirty && <Button variant="secondary" onClick={() => setState(saved)}>Descartar</Button>}
      </div>
      </div>
    </details>
  );
}

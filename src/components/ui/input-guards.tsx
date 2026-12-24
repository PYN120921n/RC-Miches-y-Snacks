'use client';

import { confirmar } from '@/components/ui/confirm';
import { useEffect } from 'react';

/** Evita que la rueda del mouse cambie precios o cantidades sin querer. */
export function InputGuards() {
  useEffect(() => {
    const onWheel = () => {
      const el = document.activeElement;
      if (el instanceof HTMLInputElement && el.type === 'number') el.blur();
    };
    document.addEventListener('wheel', onWheel, { passive: true });
    // Preguntar antes de guardar un precio o cantidad muy distinta a la anterior
    const isNum = (el: unknown): el is HTMLInputElement => el instanceof HTMLInputElement && (el.type === 'number' || el.inputMode === 'decimal') && el.name !== 'cash';
    const onFocus = (e: FocusEvent) => { if (isNum(e.target)) e.target.dataset.prev ??= e.target.value; };
    const approved = new WeakSet<HTMLFormElement>();
    const onSubmit = (e: Event) => {
      const form = e.target as HTMLFormElement;
      if (approved.delete(form)) return;
      const el = Array.from(form.elements).filter(isNum).find((i) => {
        const a = Number(i.dataset.prev), b = Number(i.value);
        return i.dataset.prev !== undefined && a > 0 && (b >= a * 2 || b <= a / 2);
      });
      if (!el) return;
      e.preventDefault();
      e.stopPropagation();
      const submitter = (e as SubmitEvent).submitter;
      void confirmar({ title: '¿Es correcto este cambio?', detail: `“${el.labels?.[0]?.textContent ?? el.name}” cambia de ${el.dataset.prev} a ${el.value}.`, ok: 'Sí, guardar' }).then((yes) => {
        if (!yes) return el.focus();
        approved.add(form);
        form.requestSubmit(submitter);
      });
    };
    document.addEventListener('focusin', onFocus);
    window.addEventListener('submit', onSubmit, true);
    return () => {
      document.removeEventListener('wheel', onWheel);
      document.removeEventListener('focusin', onFocus);
      window.removeEventListener('submit', onSubmit, true);
    };
  }, []);
  return null;
}

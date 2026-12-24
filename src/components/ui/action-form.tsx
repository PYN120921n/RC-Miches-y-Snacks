'use client';

import { useActionState, useEffect, useRef, type ReactNode } from 'react';
import { useToast } from './toast';
import type { ActionResult } from '@/lib/types';

type Action = (prev: ActionResult | null, formData: FormData) => Promise<ActionResult>;

/** Formulario conectado a una acción de servidor: muestra avisos de éxito/error y puede limpiarse al guardar. */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess,
}: {
  action: Action;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
}) {
  const [state, formAction] = useActionState(action, null);
  const { toast } = useToast();
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!state) return;
    if (state.message) toast(state.message, state.ok ? 'success' : 'error');
    if (state.ok && resetOnSuccess) ref.current?.reset();
  }, [state, toast, resetOnSuccess]);

  return (
    <form ref={ref} action={formAction} className={className}>
      {children}
      {state && !state.ok && state.message && (
        <p role="alert" className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
          {state.message}
        </p>
      )}
    </form>
  );
}

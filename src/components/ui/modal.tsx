'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** center: ventana centrada (hoja inferior en móvil) · drawer: panel lateral derecho */
  variant?: 'center' | 'drawer';
  footer?: ReactNode;
  className?: string;
}

/** Ventana modal basada en <dialog>: foco atrapado, Esc para cerrar y fondo inerte sin código extra. */
export function Modal({ open, onClose, title, children, variant = 'center', footer, className }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const drawer = variant === 'drawer';
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className={cn(
        'm-0 max-h-none overflow-hidden bg-transparent p-0 backdrop:bg-ink/50',
        drawer
          ? 'ml-auto h-dvh w-full max-w-md'
          : 'mx-auto mt-auto h-auto w-full max-w-xl sm:my-auto',
      )}
    >
      {open && (
        <div
          className={cn(
            'flex flex-col bg-white shadow-lift',
            drawer
              ? 'animate-drawer h-dvh'
              : 'animate-sheet max-h-[92dvh] rounded-t-3xl sm:max-h-[88dvh] sm:rounded-3xl',
            className,
          )}
        >
          <div className="flex items-start justify-between gap-4 border-b border-rc-100 px-5 py-4">
            <h2 id={titleId} className="text-xl font-extrabold text-rc-900">
              {title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="grid size-11 shrink-0 place-items-center rounded-full text-rc-800 hover:bg-rc-100"
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
          {footer && <div className="border-t border-rc-100 bg-rc-50 px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{footer}</div>}
        </div>
      )}
    </dialog>
  );
}

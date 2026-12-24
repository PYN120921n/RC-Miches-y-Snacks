'use client';

import { useState, type ComponentProps } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { FieldShell, controlClass } from './form';
import { cn } from '@/lib/utils';

/** Campo de contraseña con botón para mostrarla (WCAG 3.3.8: autenticación accesible, se puede pegar). */
export function PasswordField({
  label,
  hint,
  error,
  id,
  name,
  className,
  ...props
}: Omit<ComponentProps<'input'>, 'type'> & { label: string; hint?: string; error?: string }) {
  const [visible, setVisible] = useState(false);
  const fid = id ?? name ?? 'password';
  return (
    <FieldShell label={label} htmlFor={fid} hint={hint} error={error} required={props.required}>
      <div className="relative">
        <input id={fid} name={name} type={visible ? 'text' : 'password'} className={cn(controlClass, 'pr-14', className)} {...props} />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          aria-pressed={visible}
          className="absolute right-1 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full text-rc-800 hover:bg-rc-100"
        >
          {visible ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
        </button>
      </div>
    </FieldShell>
  );
}

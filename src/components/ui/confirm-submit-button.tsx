'use client';

import { confirmar } from '@/components/ui/confirm';
import { useFormStatus } from 'react-dom';
import { Button, type ButtonProps } from './button';

/** Botón de envío que pide confirmación antes de ejecutar acciones destructivas. */
export function ConfirmSubmitButton({ message, children, pendingText, ...props }: ButtonProps & { message: string; pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      loading={pending}
      onClick={async (e) => {
        e.preventDefault();
        const button = e.currentTarget;
        if (await confirmar({ title: '¿Estás seguro?', detail: message, danger: true })) button.form?.requestSubmit(button);
      }}
      {...props}
    >
      {pending && pendingText ? pendingText : children}
    </Button>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { requestPasswordReset } from '@/actions/auth';
import { ActionForm } from '@/components/ui/action-form';
import { TextField } from '@/components/ui/form';
import { SubmitButton } from '@/components/ui/submit-button';

export const metadata: Metadata = { title: 'Recuperar contraseña', robots: { index: false } };

export default function RecoverPage() {
  return (
    <>
      <h1 className="text-3xl font-black">Recuperar contraseña</h1>
      <p className="mt-1 text-ink-soft">Escribe tu correo y te enviamos un enlace para crear una nueva.</p>
      <ActionForm action={requestPasswordReset} className="mt-6 grid gap-4" resetOnSuccess>
        <TextField label="Correo" name="email" type="email" required autoComplete="email" />
        <SubmitButton size="lg" pendingText="Enviando…">
          Enviar enlace
        </SubmitButton>
      </ActionForm>
      <p className="mt-6 text-center">
        <Link href="/login" className="font-extrabold text-rc-700 underline-offset-4 hover:underline">
          Volver a iniciar sesión
        </Link>
      </p>
    </>
  );
}

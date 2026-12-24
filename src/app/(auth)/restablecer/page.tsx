import type { Metadata } from 'next';
import { updatePassword } from '@/actions/auth';
import { ActionForm } from '@/components/ui/action-form';
import { PasswordField } from '@/components/ui/password-field';
import { SubmitButton } from '@/components/ui/submit-button';

export const metadata: Metadata = { title: 'Nueva contraseña', robots: { index: false } };

export default function ResetPasswordPage() {
  return (
    <>
      <h1 className="text-3xl font-black">Crea tu nueva contraseña</h1>
      <ActionForm action={updatePassword} className="mt-6 grid gap-4">
        <PasswordField label="Nueva contraseña" name="password" required autoComplete="new-password" minLength={8} hint="Mínimo 8 caracteres." />
        <PasswordField label="Repite la contraseña" name="confirm" required autoComplete="new-password" minLength={8} />
        <SubmitButton size="lg" pendingText="Guardando…">
          Guardar contraseña
        </SubmitButton>
      </ActionForm>
    </>
  );
}

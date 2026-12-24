import type { Metadata } from 'next';
import Link from 'next/link';
import { signIn } from '@/actions/auth';
import { ActionForm } from '@/components/ui/action-form';
import { TextField } from '@/components/ui/form';
import { PasswordField } from '@/components/ui/password-field';
import { SubmitButton } from '@/components/ui/submit-button';
import { safeNext } from '@/lib/utils';

export const metadata: Metadata = { title: 'Iniciar sesión', robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  return (
    <>
      <h1 className="text-3xl font-black">Iniciar sesión</h1>
      <p className="mt-1 text-ink-soft">Entra para ver tus puntos, tus pedidos y pedir más rápido.</p>
      {error === 'enlace' && (
        <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
          El enlace no es válido o ya venció. Inicia sesión o pide uno nuevo.
        </p>
      )}
      <ActionForm action={signIn} className="mt-6 grid gap-4">
        <input type="hidden" name="next" value={safeNext(next, '/cuenta')} />
        <TextField label="Correo" name="email" type="email" required autoComplete="email" />
        <PasswordField label="Contraseña" name="password" required autoComplete="current-password" />
        <SubmitButton size="lg" pendingText="Entrando…">
          Entrar
        </SubmitButton>
      </ActionForm>
      <div className="mt-6 grid gap-1 text-center">
        <Link href="/recuperar" className="min-h-11 py-2 font-bold text-rc-700 underline-offset-4 hover:underline">
          Olvidé mi contraseña
        </Link>
        <p className="text-ink-soft">
          ¿Aún no tienes cuenta?{' '}
          <Link href={`/registro?next=${encodeURIComponent(safeNext(next, '/cuenta'))}`} className="font-extrabold text-rc-700 underline-offset-4 hover:underline">
            Crea una gratis
          </Link>
        </p>
      </div>
    </>
  );
}

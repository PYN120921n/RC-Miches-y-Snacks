import type { Metadata } from 'next';
import Link from 'next/link';
import { signUp } from '@/actions/auth';
import { ActionForm } from '@/components/ui/action-form';
import { CheckField, TextField } from '@/components/ui/form';
import { PasswordField } from '@/components/ui/password-field';
import { SubmitButton } from '@/components/ui/submit-button';
import { getSettings } from '@/lib/data';
import { formatMXN, safeNext } from '@/lib/utils';

export const metadata: Metadata = { title: 'Crear cuenta', robots: { index: false } };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next, '/cuenta');
  const { loyalty } = await getSettings();
  return (
    <>
      <h1 className="text-3xl font-black">Crear cuenta</h1>
      <p className="mt-1 text-ink-soft">
        {loyalty.enabled
          ? `Gana 1 punto por cada ${formatMXN(loyalty.pesos_per_point)} y cámbialos por productos.${loyalty.welcome_points > 0 ? ` Te regalamos ${loyalty.welcome_points} puntos al empezar.` : ''}`
          : 'Guarda tus datos y sigue tus pedidos.'}
      </p>
      <ActionForm action={signUp} className="mt-6 grid gap-4">
        <input type="hidden" name="next" value={next} />
        <TextField label="Nombre" name="name" required autoComplete="name" maxLength={80} />
        <TextField label="Correo" name="email" type="email" required autoComplete="email" />
        <TextField label="WhatsApp" name="phone" type="tel" inputMode="tel" required autoComplete="tel-national" hint="10 dígitos. Lo usamos para avisarte de tus pedidos." />
        <PasswordField label="Contraseña" name="password" required autoComplete="new-password" minLength={8} hint="Mínimo 8 caracteres." />
        <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
          <label>
            No llenar este campo
            <input name="website" tabIndex={-1} autoComplete="off" />
          </label>
        </div>
        <CheckField
          name="consent"
          required
          label={
            <>
              He leído el{' '}
              <Link href="/privacidad" target="_blank" className="font-bold text-rc-700 underline">
                Aviso de privacidad
              </Link>{' '}
              y los{' '}
              <Link href="/terminos" target="_blank" className="font-bold text-rc-700 underline">
                Términos
              </Link>
              .
            </>
          }
        />
        <SubmitButton size="lg" pendingText="Creando tu cuenta…">
          Crear mi cuenta
        </SubmitButton>
      </ActionForm>
      <p className="mt-6 text-center text-ink-soft">
        ¿Ya tienes cuenta?{' '}
        <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-extrabold text-rc-700 underline-offset-4 hover:underline">
          Inicia sesión
        </Link>
      </p>
    </>
  );
}

'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { THEMES } from '@/lib/themes';
import { getProfile, getUser } from '@/lib/auth';
import { dbMessage } from '@/lib/errors';
import { isValidPhone, normalizePhone } from '@/lib/utils';
import type { ActionResult } from '@/lib/types';

export async function updateProfile(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const user = await getUser();
  if (!user) return { ok: false, message: 'Inicia sesión para continuar.' };

  const name = String(formData.get('name') ?? '').trim();
  const phone = normalizePhone(String(formData.get('phone') ?? ''));
  if (name.length < 2) return { ok: false, message: 'Escribe tu nombre.' };
  if (!isValidPhone(phone)) return { ok: false, message: 'Escribe tu WhatsApp a 10 dígitos.' };

  // Solo si cambia, para no bloquear cuentas antiguas que ya compartían número.
  if (phone !== (await getProfile())?.phone) {
    const { count } = await createServiceClient().from('profiles').select('id', { count: 'exact', head: true }).eq('phone', phone).neq('id', user.id);
    if (count) return { ok: false, message: 'Ese WhatsApp ya está en otra cuenta.' };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from('profiles')
    .update({ full_name: name.slice(0, 80), phone, marketing_opt_in: formData.get('marketing') === 'on' })
    .eq('id', user.id);
  if (error) return { ok: false, message: dbMessage(error) };
  revalidatePath('/cuenta');
  return { ok: true, message: 'Tus datos se guardaron.' };
}

/** Derecho de cancelación (LFPDPPP · ARCO): elimina la cuenta y sus puntos; los pedidos se conservan sin vínculo a la cuenta. */
export async function deleteAccount(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const user = await getUser();
  if (!user) return { ok: false, message: 'Inicia sesión para continuar.' };
  if (String(formData.get('confirm') ?? '').trim().toUpperCase() !== 'ELIMINAR') {
    return { ok: false, message: 'Escribe ELIMINAR para confirmar.' };
  }
  const service = createServiceClient();
  const avatar = (await getProfile())?.avatar_path;
  if (avatar) await service.storage.from('avatars').remove([avatar]);
  const { error } = await service.auth.admin.deleteUser(user.id);
  if (error) {
    console.error('[deleteAccount]', error.message);
    return { ok: false, message: 'No pudimos eliminar tu cuenta. Escríbenos y lo resolvemos.' };
  }
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/');
}

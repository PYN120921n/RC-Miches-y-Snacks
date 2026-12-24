'use server';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { SITE_URL } from '@/lib/env';
import { EMAIL_RE, isValidPhone, normalizePhone, safeNext } from '@/lib/utils';
import type { ActionResult } from '@/lib/types';

export async function signIn(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const password = String(formData.get('password') ?? '');
  const next = safeNext(String(formData.get('next') ?? ''), '/cuenta');
  if (!EMAIL_RE.test(email) || !password) return { ok: false, message: 'Escribe tu correo y tu contraseña.' };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { ok: false, message: 'Correo o contraseña incorrectos.' };
  const { data: p } = await supabase.from('profiles').select('theme').eq('id', data.user.id).maybeSingle();
  if (p?.theme) (await cookies()).set('tema', p.theme, { path: '/', maxAge: 31536000, sameSite: 'lax' });
  redirect(next);
}

export async function signUp(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  if (String(formData.get('website') ?? '') !== '') return { ok: true }; // señuelo anti-bots

  const name = String(formData.get('name') ?? '').trim();
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const phone = normalizePhone(String(formData.get('phone') ?? ''));
  const password = String(formData.get('password') ?? '');
  const consent = formData.get('consent') === 'on';

  if (name.length < 2) return { ok: false, message: 'Escribe tu nombre.' };
  if (!EMAIL_RE.test(email)) return { ok: false, message: 'Escribe un correo válido.' };
  if (!isValidPhone(phone)) return { ok: false, message: 'Escribe tu WhatsApp a 10 dígitos.' };
  if (password.length < 8) return { ok: false, message: 'La contraseña debe tener al menos 8 caracteres.' };
  if (!consent) return { ok: false, message: 'Debes aceptar el aviso de privacidad para crear tu cuenta.' };

  const { count } = await createServiceClient().from('profiles').select('id', { count: 'exact', head: true }).eq('phone', phone);
  if (count) return { ok: false, message: 'Ese WhatsApp ya tiene una cuenta. Inicia sesión.' };

  const service = createServiceClient();
  const ip = (await headers()).get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  const recent = await service.from('signup_attempts').select('ip', { count: 'exact', head: true }).eq('ip', ip).gte('created_at', new Date(Date.now() - 3_600_000).toISOString());
  if ((recent.count ?? 0) >= 5) return { ok: false, message: 'Demasiados registros desde tu conexión. Intenta en una hora.' };
  await service.from('signup_attempts').insert({ ip });

  // Sin confirmación por correo: el servidor crea la cuenta ya confirmada e inicia sesión.
  const { error } = await createServiceClient().auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: name, phone } });
  if (error) {
    console.error('[signUp]', error.message);
    return { ok: false, message: 'No pudimos crear tu cuenta. Si ya tienes una con ese correo, inicia sesión.' };
  }
  const supabase = await createClient();
  const { error: loginError } = await supabase.auth.signInWithPassword({ email, password });
  if (loginError) return { ok: true, message: 'Cuenta creada. Ya puedes iniciar sesión.' };
  redirect(safeNext(String(formData.get('next') ?? ''), '/cuenta'));
}

export async function requestPasswordReset(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return { ok: false, message: 'Escribe un correo válido.' };
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${SITE_URL}/auth/callback?next=/restablecer` });
  // Misma respuesta exista o no el correo (evita enumerar cuentas)
  return { ok: true, message: 'Si el correo existe, te enviamos un enlace para crear una nueva contraseña.' };
}

export async function updatePassword(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const password = String(formData.get('password') ?? '');
  const confirm = String(formData.get('confirm') ?? '');
  if (password.length < 8) return { ok: false, message: 'La contraseña debe tener al menos 8 caracteres.' };
  if (password !== confirm) return { ok: false, message: 'Las contraseñas no coinciden.' };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { ok: false, message: 'No pudimos cambiar tu contraseña. Abre de nuevo el enlace del correo.' };
  redirect('/cuenta');
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/');
}

import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import type { Profile } from '@/lib/types';

/** Persona autenticada (verificada contra Supabase Auth). Una sola consulta por petición. */
export const getUser = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
});

export const getProfile = cache(async (): Promise<Profile | null> => {
  const user = await getUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
  return (data as Profile | null) ?? null;
});

/** Para páginas: redirige si no hay sesión o permisos. */
export async function requireStaff(next = '/admin'): Promise<Profile> {
  const profile = await getProfile();
  if (!profile) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (profile.role !== 'staff' && profile.role !== 'admin') redirect('/');
  return profile;
}
export async function requireAdmin(next = '/admin'): Promise<Profile> {
  const profile = await requireStaff(next);
  if (profile.role !== 'admin') redirect('/admin');
  return profile;
}

/** Para acciones de servidor: devuelven null en lugar de redirigir. */
export async function getStaff(): Promise<Profile | null> {
  const profile = await getProfile();
  return profile && (profile.role === 'staff' || profile.role === 'admin') ? profile : null;
}
export async function getAdmin(): Promise<Profile | null> {
  const profile = await getProfile();
  return profile && profile.role === 'admin' ? profile : null;
}

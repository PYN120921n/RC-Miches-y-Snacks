'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { getAdmin } from '@/lib/auth';
import { getSettings } from '@/lib/data';
import { isValidClabe } from '@/lib/utils';
import { dbMessage } from '@/lib/errors';
import { PRIVATE_KEYS, SETTING_KEYS, validateSetting, type SettingKey } from '@/lib/settings';
import type { ActionResult } from '@/lib/types';

export async function saveSetting(key: string, value: unknown): Promise<ActionResult> {
  const admin = await getAdmin();
  if (!admin) return { ok: false, message: 'Solo la administración puede cambiar la configuración.' };
  if (!(SETTING_KEYS as string[]).includes(key)) return { ok: false, message: 'Sección no válida.' };
  const k = key as SettingKey;

  const checked = validateSetting(k, value);
  if (!checked.ok) return { ok: false, message: checked.error };

  if (k === 'bank_account') {
    const clabe = ((checked.value as { clabe?: string }).clabe ?? '').replace(/\s/g, '');
    if (clabe && !isValidClabe(clabe)) return { ok: false, message: 'La CLABE no es válida. Revisa los 18 dígitos.' };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from('settings')
    .upsert({ key: k, value: checked.value, is_public: !PRIVATE_KEYS.includes(k), updated_by: admin.id }, { onConflict: 'key' });
  if (error) return { ok: false, message: dbMessage(error) };

  revalidatePath('/', 'layout');
  return { ok: true, message: 'Configuración guardada.' };
}

/** Pausa o reanuda la recepción de pedidos con un solo toque. */
export async function setAccepting(accepting: boolean): Promise<ActionResult> {
  const admin = await getAdmin();
  if (!admin) return { ok: false, message: 'Solo la administración puede hacer esto.' };
  const settings = await getSettings();
  const supabase = await createClient();
  const { error } = await supabase
    .from('settings')
    .upsert({ key: 'ordering', value: { ...settings.ordering, accepting }, is_public: true, updated_by: admin.id }, { onConflict: 'key' });
  if (error) return { ok: false, message: dbMessage(error) };
  revalidatePath('/', 'layout');
  return { ok: true, message: accepting ? 'Pedidos activados.' : 'Pedidos en pausa.' };
}

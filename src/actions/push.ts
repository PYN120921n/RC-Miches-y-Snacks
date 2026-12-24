'use server';

import { z } from 'zod';
import { getStaff, getUser } from '@/lib/auth';
import { isPushEndpoint } from '@/lib/push';
import { createServiceClient } from '@/lib/supabase/service';
import type { ActionResult } from '@/lib/types';
import { isUuid } from '@/lib/utils';

const schema = z.object({
  code: z.string().regex(/^RC-\d{4,}$/),
  token: z.string().optional(),
  endpoint: z.url().max(600).refine(isPushEndpoint),
  p256dh: z.string().max(200),
  auth: z.string().max(100),
});
const FAIL: ActionResult = { ok: false, message: 'No se pudo activar el aviso.' };

/** Guarda la suscripción push de un pedido (con el enlace de seguimiento o con la sesión del dueño). */
export async function subscribePush(input: unknown): Promise<ActionResult> {
  const p = schema.safeParse(input);
  if (!p.success) return FAIL;
  const db = createServiceClient();
  const { data: o } = await db.from('orders').select('id, user_id, tracking_token').eq('code', p.data.code).maybeSingle();
  if (!o) return FAIL;
  const user = await getUser();
  const byToken = !!p.data.token && isUuid(p.data.token) && p.data.token === o.tracking_token;
  if (!byToken && !(user && o.user_id === user.id)) return FAIL;
  const { error } = await db.from('push_subscriptions').upsert({ endpoint: p.data.endpoint, order_id: o.id, p256dh: p.data.p256dh, auth: p.data.auth });
  return error ? FAIL : { ok: true, message: 'Avisos activados.' };
}

/** Guarda la suscripción push de una persona del personal (avisos de pedidos nuevos). */
export async function subscribeStaffPush(input: unknown): Promise<ActionResult> {
  const staff = await getStaff();
  const p = schema.pick({ endpoint: true, p256dh: true, auth: true }).safeParse(input);
  if (!staff || !p.success) return FAIL;
  const { error } = await createServiceClient().from('push_subscriptions').upsert({ ...p.data, order_id: null, user_id: staff.id });
  return error ? FAIL : { ok: true, message: 'Avisos activados.' };
}

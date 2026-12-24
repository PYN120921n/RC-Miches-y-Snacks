import webpush from 'web-push';
import { statusLabel } from '@/lib/order-status';
import { createServiceClient } from '@/lib/supabase/service';
import { SITE_URL } from '@/lib/env';
import type { Fulfillment, OrderStatus } from '@/lib/types';

/** Servicios de push de los navegadores: evita que se registren destinos arbitrarios. */
const PUSH_HOSTS = ['googleapis.com', 'push.services.mozilla.com', 'push.apple.com', 'notify.windows.com'];
export const isPushEndpoint = (url: string) => {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && PUSH_HOSTS.some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`));
  } catch {
    return false;
  }
};

function ready() {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;
  try {
    webpush.setVapidDetails(process.env.VAPID_SUBJECT || SITE_URL, pub, priv);
    return true;
  } catch {
    return false;
  }
}

/** Envía una notificación push al cliente de un pedido (por defecto, su estado actual). */
export async function notifyOrder(orderId: string, body?: string): Promise<void> {
  if (!ready()) return;
  const db = createServiceClient();
  const { data } = await db
    .from('orders')
    .select('code, status, fulfillment, tracking_token, push_subscriptions(endpoint, p256dh, auth)')
    .eq('id', orderId)
    .maybeSingle();
  const o = data as unknown as {
    code: string;
    status: OrderStatus;
    fulfillment: Fulfillment;
    tracking_token: string;
    push_subscriptions: { endpoint: string; p256dh: string; auth: string }[];
  } | null;
  if (!o || o.push_subscriptions.length === 0) return;
  const { data: s } = await db.from('settings').select('value').eq('key', 'business').maybeSingle();
  const payload = JSON.stringify({
    title: (s?.value as { name?: string } | null)?.name ?? 'Tu pedido',
    body: body ?? `Pedido ${o.code}: ${statusLabel(o.status, o.fulfillment)}`,
    url: `/pedido/${o.code}?t=${o.tracking_token}`,
    tag: o.code,
  });
  await deliver(db, o.push_subscriptions, payload);
}

type Sub = { endpoint: string; p256dh: string; auth: string };

async function deliver(db: ReturnType<typeof createServiceClient>, subs: Sub[], payload: string) {
  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, payload, { TTL: 3600 });
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await db.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
      }
    }),
  );
}

/** Avisa con push a todo el personal (por ejemplo, cuando entra un pedido nuevo). */
export async function notifyStaff(body: string, url = '/admin/pedidos'): Promise<void> {
  if (!ready()) return;
  const db = createServiceClient();
  const { data: staff } = await db.from('profiles').select('id').in('role', ['staff', 'admin']);
  const ids = (staff ?? []).map((p: { id: string }) => p.id);
  if (ids.length === 0) return;
  const { data: subs } = await db.from('push_subscriptions').select('endpoint, p256dh, auth').in('user_id', ids);
  const { data: s } = await db.from('settings').select('value').eq('key', 'business').maybeSingle();
  const title = (s?.value as { name?: string } | null)?.name ?? 'Pedidos';
  await deliver(db, (subs ?? []) as Sub[], JSON.stringify({ title, body, url, tag: 'nuevo-pedido' }));
}

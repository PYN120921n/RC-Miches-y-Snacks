const b64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), (c) => c.charCodeAt(0));

/** Registra el service worker y devuelve la suscripción push de este navegador (o null si no se puede). */
export async function registerPush(): Promise<{ endpoint: string; p256dh: string; auth: string } | null> {
  const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!key || !('serviceWorker' in navigator) || !('PushManager' in window)) return null;
  try {
    const reg = await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) }));
    const k = sub.toJSON().keys;
    return k?.p256dh && k.auth ? { endpoint: sub.endpoint, p256dh: k.p256dh, auth: k.auth } : null;
  } catch {
    return null;
  }
}

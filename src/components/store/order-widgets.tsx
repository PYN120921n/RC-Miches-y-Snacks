'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Copy, Upload } from 'lucide-react';
import { uploadPaymentProof } from '@/actions/orders';
import { subscribePush } from '@/actions/push';
import { useAlerts } from '@/lib/use-alerts';
import { ActionForm } from '@/components/ui/action-form';
import { SubmitButton } from '@/components/ui/submit-button';

/** Refresca la página de seguimiento cada cierto tiempo mientras el pedido sigue activo. */
export function AutoRefresh({ active, seconds = 20 }: { active: boolean; seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') router.refresh();
    }, seconds * 1000);
    return () => window.clearInterval(id);
  }, [active, seconds, router]);
  return null;
}

export function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      aria-label={`Copiar ${label}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 2000);
        } catch {
          /* el navegador no permitió copiar */
        }
      }}
      className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-extrabold text-rc-700 hover:bg-rc-100"
    >
      {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
      <span aria-live="polite">{copied ? 'Copiado' : 'Copiar'}</span>
    </button>
  );
}

export function ProofUploader({ code, token, replace }: { code: string; token: string; replace?: boolean }) {
  return (
    <ActionForm action={uploadPaymentProof} className="grid gap-3" resetOnSuccess>
      <input type="hidden" name="code" value={code} />
      <input type="hidden" name="token" value={token} />
      <label className="grid gap-1.5">
        <span className="text-sm font-bold text-rc-900">{replace ? 'Subir otro comprobante' : 'Sube tu comprobante de pago'}</span>
        <input
          type="file"
          name="file"
          required
          accept="image/jpeg,image/png,image/webp,application/pdf"
          className="block w-full cursor-pointer rounded-xl border border-rc-200 bg-white p-2 text-sm file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-rc-100 file:px-4 file:py-2 file:font-bold file:text-rc-800"
        />
        <span className="text-sm text-ink-soft">Foto o captura (JPG, PNG, WEBP) o PDF, hasta 5 MB.</span>
      </label>
      <SubmitButton pendingText="Subiendo…" className="w-fit">
        <Upload className="size-4" aria-hidden />
        Enviar comprobante
      </SubmitButton>
    </ActionForm>
  );
}

/** Avisa al cliente (sonido y notificación) cuando cambia el estado o el repartidor lo contacta. */
export function StatusAlerts({ label, active, code, token }: { label: string; active: boolean; code: string; token: string }) {
  const { beep, badge } = useAlerts(() => enablePush(code, token));
  const prev = useRef(label);
  useEffect(() => {
    if (prev.current === label) return;
    prev.current = label;
    beep();
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') new Notification('Tu pedido cambió', { body: label });
  }, [label, beep]);
  return active ? badge : null;
}

const b64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), (c) => c.charCodeAt(0));

/** Registra el service worker y guarda la suscripción push del pedido. */
async function enablePush(code: string, token: string): Promise<'ok' | 'unsupported' | 'denied' | 'error'> {
  const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!key || !('serviceWorker' in navigator) || !('PushManager' in window)) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  try {
    const reg = await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) }));
    const keys = sub.toJSON().keys;
    const res = await subscribePush({ code, token, endpoint: sub.endpoint, p256dh: keys?.p256dh, auth: keys?.auth });
    return res.ok ? 'ok' : 'error';
  } catch {
    return (Notification.permission as string) === 'denied' ? 'denied' : 'error';
  }
}

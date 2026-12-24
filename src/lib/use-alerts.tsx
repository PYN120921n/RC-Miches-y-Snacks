'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

type Perm = NotificationPermission | 'unsupported';

/** Sonido y push siempre encendidos: se activan con el primer toque y se renuevan solos. */
export function useAlerts(subscribe: () => unknown) {
  const ctx = useRef<AudioContext | null>(null);
  const sub = useRef(subscribe);
  const [perm, setPerm] = useState<Perm>('granted');
  useEffect(() => { sub.current = subscribe; });

  const enable = useCallback(async () => {
    ctx.current ??= new AudioContext();
    void ctx.current.resume();
    if (typeof Notification === 'undefined') return setPerm('unsupported');
    const p = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
    setPerm(p);
    if (p === 'granted') sub.current();
  }, []);

  useEffect(() => {
    const p = typeof Notification === 'undefined' ? 'unsupported' : Notification.permission;
    queueMicrotask(() => setPerm(p));
    if (p === 'granted') sub.current();
    const first = () => void enable();
    window.addEventListener('click', first, { once: true });
    return () => window.removeEventListener('click', first);
  }, [enable]);

  const beep = useCallback(() => {
    const c = ctx.current;
    if (!c) return;
    [880, 1175, 880].forEach((f, i) => {
      const o = c.createOscillator();
      const g = c.createGain();
      o.frequency.value = f;
      g.gain.value = 0.25;
      o.connect(g).connect(c.destination);
      o.start(c.currentTime + i * 0.25);
      o.stop(c.currentTime + i * 0.25 + 0.18);
    });
    navigator.vibrate?.([200, 100, 200]);
  }, []);

  const badge = (
    <button type="button" onClick={() => void enable()} className={`no-print w-fit rounded-2xl px-4 py-2 text-left text-sm font-bold ${perm === 'granted' ? 'text-ink-soft' : 'bg-amber-100 text-amber-950'}`}>
      {perm === 'granted' ? '🔔 Avisos activados'
        : perm === 'default' ? '🔔 Toca aquí y elige “Permitir” para recibir avisos'
        : perm === 'denied' ? '🔕 Avisos bloqueados. Toca el candado junto a la dirección y permite las notificaciones.'
        : '🔔 En iPhone: Compartir → “Agregar a inicio” para recibir avisos.'}
    </button>
  );
  return { beep, badge };
}

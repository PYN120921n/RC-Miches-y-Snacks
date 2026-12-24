'use client';

import { useEffect, useState } from 'react';
import { Button } from './button';
import { Modal } from './modal';

interface Ask { title: string; detail?: string; ok?: string; danger?: boolean }
type Pending = Ask & { id: number; done: (yes: boolean) => void };
let show: ((p: Pending) => void) | null = null;
let count = 0;

/** Confirmación con el diseño de la página (sustituye a los avisos del navegador). */
export function confirmar(ask: Ask) {
  return new Promise<boolean>((done) => (show ? show({ ...ask, id: ++count, done }) : done(false)));
}

export function ConfirmHost() {
  const [p, setP] = useState<Pending | null>(null);
  useEffect(() => {
    show = setP;
    return () => { show = null; };
  }, []);
  if (!p) return null;
  const close = (yes: boolean) => {
    p.done(yes);
    setP(null);
  };
  return (
    <Modal key={p.id} open onClose={() => close(false)} title={p.title} footer={
      <div className="flex flex-wrap justify-end gap-3">
        <Button size="lg" variant="secondary" onClick={() => close(false)}>No, volver</Button>
        <Button size="lg" variant={p.danger ? 'danger' : 'primary'} onClick={() => close(true)}>{p.ok ?? 'Sí, continuar'}</Button>
      </div>
    }>
      <p className="whitespace-pre-line text-lg">{p.detail}</p>
    </Modal>
  );
}

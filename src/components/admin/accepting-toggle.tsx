'use client';

import { confirmar } from '@/components/ui/confirm';
import { useState, useTransition } from 'react';
import { setAccepting } from '@/actions/admin-settings';
import { useToast } from '@/components/ui/toast';
import { Toggle } from '@/components/ui/form';

export function AcceptingToggle({ initial, canEdit }: { initial: boolean; canEdit: boolean }) {
  const [on, setOn] = useState(initial);
  const [pending, startTransition] = useTransition();
  const { toast } = useToast();
  return (
    <Toggle
      checked={on}
      disabled={!canEdit || pending}
      onChange={async (e) => {
        const next = e.target.checked;
        if (!next && !(await confirmar({ title: '¿Pausar los pedidos en línea?', detail: 'Los clientes no podrán pedir hasta que los reanudes.', ok: 'Sí, pausar', danger: true }))) return;
        setOn(next);
        startTransition(async () => {
          const res = await setAccepting(next);
          if (!res.ok) {
            setOn(!next);
            toast(res.message ?? 'No se pudo cambiar.', 'error');
          } else {
            toast(res.message ?? 'Listo.', 'success');
          }
        });
      }}
      label={on ? 'Recibiendo pedidos' : 'Pedidos en pausa'}
      description={canEdit ? 'Pausa o reanuda los pedidos en línea con un toque.' : 'Solo la administración puede cambiarlo.'}
    />
  );
}

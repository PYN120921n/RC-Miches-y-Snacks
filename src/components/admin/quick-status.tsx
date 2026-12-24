'use client';

import { useTransition } from 'react';
import { changeOrderStatus } from '@/actions/admin-orders';
import { Button } from '@/components/ui/button';
import { confirmar } from '@/components/ui/confirm';
import { useToast } from '@/components/ui/toast';
import type { OrderStatus } from '@/lib/types';

/** Un toque avanza; solo pregunta al entregar, porque no se puede deshacer. */
export function QuickStatus({ orderId, to, label, collect }: { orderId: string; to: OrderStatus; label: string; collect?: string }) {
  const [pending, start] = useTransition();
  const { toast } = useToast();
  return (
    <Button
      className="w-full"
      loading={pending}
      onClick={async () => {
        if (to === 'preparing') window.open(`/ticket/${orderId}?auto=1`, '_blank', 'noopener');
        if (to === 'completed' && !(await confirmar({ title: collect ? `¿Cobraste ${collect}?` : '¿Ya se entregó?', detail: '', ok: 'Sí, entregado' }))) return;
        start(async () => {
          const res = await changeOrderStatus(orderId, to);
          if (!res.ok) toast(res.message ?? 'No se pudo actualizar.', 'error');
        });
      }}
    >
      {label}
    </Button>
  );
}

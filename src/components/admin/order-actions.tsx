'use client';

import { confirmar } from '@/components/ui/confirm';
import { useState, useTransition } from 'react';
import Link from 'next/link';
import { Check, ExternalLink, MessageCircle, Printer, X } from 'lucide-react';
import { changeOrderStatus, changePaymentStatus } from '@/actions/admin-orders';
import { Button } from '@/components/ui/button';
import { controlClass } from '@/components/ui/form';
import { QuickStatus } from '@/components/admin/quick-status';
import { useToast } from '@/components/ui/toast';
import { mainAction, nextStatuses } from '@/lib/order-status';
import type { ActionResult, Fulfillment, OrderStatus, PaymentMethod, PaymentStatus } from '@/lib/types';

interface Props {
  orderId: string;
  status: OrderStatus;
  fulfillment: Fulfillment;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  proofUrl: string | null;
  whatsapp: string | null;
  needsTransferOk: boolean;
  total: string;
}

export function OrderActions({ orderId, status, fulfillment, paymentMethod, paymentStatus, proofUrl, whatsapp, needsTransferOk, total }: Props) {
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const [cancelReason, setCancelReason] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [rejecting, setRejecting] = useState(false);

  const next = nextStatuses({ status, fulfillment });
  const action = mainAction({ status, fulfillment, payment_method: paymentMethod, payment_status: paymentStatus }, needsTransferOk);
  const main = action === 'pay' ? null : action;
  const canCancel = next.includes('cancelled');
  const canPay = paymentStatus !== 'paid' && paymentStatus !== 'refunded' && status !== 'cancelled';

  function run(fn: () => Promise<ActionResult>, after?: () => void) {
    startTransition(async () => {
      const res = await fn();
      toast(res.message ?? (res.ok ? 'Listo.' : 'No se pudo completar.'), res.ok ? 'success' : 'error');
      if (res.ok) after?.();
    });
  }

  return (
    <div className="grid gap-6">
      {main && <QuickStatus orderId={orderId} to={main.to} label={main.label} collect={paymentMethod === 'cash' && paymentStatus !== 'paid' ? total : undefined} />}

      {canPay && (
        <section aria-labelledby="pago" className="grid gap-3 rounded-2xl bg-rc-50 p-4">
          <h2 id="pago" className="text-xl font-extrabold">Pago</h2>
          {proofUrl && (
            <a href={proofUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 w-fit items-center gap-2 rounded-full border border-rc-200 bg-white px-4 font-extrabold text-rc-800 hover:bg-rc-100">
              <ExternalLink className="size-4" aria-hidden />
              Ver comprobante
            </a>
          )}
          <div className="flex flex-wrap gap-2">
            <Button loading={pending} onClick={async () => (await confirmar({ title: '¿Ya recibiste el dinero?', detail: 'Revisa tu cuenta o la caja antes de marcarlo como pagado.', ok: 'Sí, marcar pagado' })) && run(() => changePaymentStatus(orderId, 'paid'))}>
              <Check className="size-4" aria-hidden />
              {paymentMethod === 'transfer' ? 'Confirmar pago recibido' : 'Marcar como pagado'}
            </Button>
            {paymentStatus === 'proof_uploaded' && (
              <Button variant="secondary" onClick={() => setRejecting((r) => !r)} aria-expanded={rejecting}>
                <X className="size-4" aria-hidden />
                Rechazar comprobante
              </Button>
            )}
          </div>
          {rejecting && (
            <div className="grid gap-2">
              <label htmlFor="rechazo" className="text-sm font-bold">Motivo (se guarda en el historial)</label>
              <input id="rechazo" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} maxLength={160} placeholder="Ej. El monto no coincide" className={controlClass} />
              <Button
                variant="danger"
                size="sm"
                className="w-fit"
                loading={pending}
                disabled={rejectReason.trim() === ''}
                onClick={() => run(() => changePaymentStatus(orderId, 'pending', rejectReason), () => { setRejecting(false); setRejectReason(''); })}
              >
                Confirmar rechazo
              </Button>
            </div>
          )}
        </section>
      )}

      <div className="flex flex-wrap gap-2">
        <Link href={`/ticket/${orderId}?auto=1`} target="_blank" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-rc-200 bg-white px-4 font-extrabold text-rc-800 hover:bg-rc-100">
          <Printer className="size-4" aria-hidden />
          Imprimir ticket
        </Link>
        {whatsapp && (
          <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-rc-200 bg-white px-4 font-extrabold text-rc-800">
            <MessageCircle className="size-4" aria-hidden />
            WhatsApp
          </a>
        )}
      </div>

      {canCancel && (
        <details className="rounded-2xl border border-red-200 p-4">
          <summary className="min-h-11 cursor-pointer py-2 font-extrabold text-red-800">Cancelar este pedido</summary>
          <div className="mt-3 grid gap-2">
            <label htmlFor="cancelar" className="text-sm font-bold">Motivo de la cancelación (el cliente lo verá)</label>
            <input id="cancelar" value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} maxLength={160} placeholder="Ej. Sin existencias de un producto" className={controlClass} />
            <p className="text-sm text-ink-soft">Se devuelven los puntos canjeados y las existencias.</p>
            <Button variant="danger" className="w-fit" loading={pending} disabled={cancelReason.trim() === ''} onClick={() => run(() => changeOrderStatus(orderId, 'cancelled', cancelReason))}>
              Cancelar pedido
            </Button>
          </div>
        </details>
      )}
    </div>
  );
}

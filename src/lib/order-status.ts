import type { Fulfillment, OrderStatus, PaymentMethod, PaymentStatus } from './types';

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: 'Recibido',
  confirmed: 'Confirmado',
  preparing: 'Preparando',
  ready: 'Listo',
  out_for_delivery: 'En camino',
  completed: 'Completado',
  cancelled: 'Cancelado',
};

export function statusLabel(status: OrderStatus, fulfillment: Fulfillment): string {
  if (status === 'ready') return fulfillment === 'pickup' ? 'Listo para recoger' : 'Listo para enviar';
  if (status === 'completed') return fulfillment === 'pickup' ? 'Entregado en tienda' : 'Entregado';
  return STATUS_LABEL[status];
}

export type Tone = 'amber' | 'blue' | 'violet' | 'green' | 'red' | 'gray' | 'rose';

export const STATUS_TONE: Record<OrderStatus, Tone> = {
  pending: 'amber',
  confirmed: 'blue',
  preparing: 'violet',
  ready: 'green',
  out_for_delivery: 'blue',
  completed: 'gray',
  cancelled: 'red',
};

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  transfer: 'Transferencia',
  cash: 'Efectivo',
  card: 'Tarjeta',
};

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  pending: 'Pago pendiente',
  proof_uploaded: 'Comprobante por revisar',
  paid: 'Pagado',
  refunded: 'Reembolsado',
};

export const PAYMENT_STATUS_TONE: Record<PaymentStatus, Tone> = {
  pending: 'amber',
  proof_uploaded: 'blue',
  paid: 'green',
  refunded: 'gray',
};

/** Espejo de las transiciones permitidas en public.set_order_status (SQL). */
export function nextStatuses(order: { status: OrderStatus; fulfillment: Fulfillment }): OrderStatus[] {
  switch (order.status) {
    case 'pending':
      return ['confirmed', 'preparing', 'cancelled'];
    case 'confirmed':
      return ['preparing', 'cancelled'];
    case 'preparing':
      return ['ready', 'cancelled'];
    case 'ready':
      return order.fulfillment === 'delivery' ? ['out_for_delivery', 'cancelled'] : ['completed', 'cancelled'];
    case 'out_for_delivery':
      return ['completed', 'cancelled'];
    default:
      return [];
  }
}

/** Pasos visibles para el cliente en la página de seguimiento. */
export function trackerSteps(order: { fulfillment: Fulfillment; payment_method: PaymentMethod }): { key: OrderStatus; label: string }[] {
  const steps: { key: OrderStatus; label: string }[] = [
    { key: 'pending', label: 'Pedido recibido' },
    { key: 'confirmed', label: order.payment_method === 'transfer' ? 'Pago confirmado' : 'Confirmado' },
    { key: 'preparing', label: 'Preparando' },
    { key: 'ready', label: order.fulfillment === 'pickup' ? 'Listo para recoger' : 'Listo' },
  ];
  if (order.fulfillment === 'delivery') steps.push({ key: 'out_for_delivery', label: 'En camino' });
  steps.push({ key: 'completed', label: order.fulfillment === 'pickup' ? 'Recogido' : 'Entregado' });
  return steps;
}

export const STATUS_ORDER: OrderStatus[] = ['pending', 'confirmed', 'preparing', 'ready', 'out_for_delivery', 'completed'];
export const ACTIVE_STATUSES: OrderStatus[] = ['pending', 'confirmed', 'preparing', 'ready', 'out_for_delivery'];

/** Único botón principal por pedido. 'pay' = falta validar la transferencia. */
export function mainAction(
  o: { status: OrderStatus; fulfillment: Fulfillment; payment_method: PaymentMethod; payment_status: PaymentStatus },
  needsTransferOk: boolean,
): { to: OrderStatus; label: string } | 'pay' | null {
  switch (o.status) {
    case 'pending':
    case 'confirmed':
      return needsTransferOk && o.payment_method === 'transfer' && o.payment_status !== 'paid' ? 'pay' : { to: 'preparing', label: 'Aceptar' };
    case 'preparing':
      return { to: 'ready', label: 'Listo' };
    case 'ready':
      return o.fulfillment === 'delivery' ? { to: 'out_for_delivery', label: 'Salió' } : { to: 'completed', label: 'Entregado' };
    case 'out_for_delivery':
      return { to: 'completed', label: 'Entregado' };
    default:
      return null;
  }
}

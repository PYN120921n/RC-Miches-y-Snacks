import { formatMXN, normalizePhone } from './utils';
import type { Fulfillment, OrderStatus } from './types';

/** Enlace de WhatsApp (México, +52). El teléfono se guarda a 10 dígitos. */
export function waLink(phone: string, text?: string): string {
  const base = `https://wa.me/52${normalizePhone(phone)}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

export function orderToStoreMessage(o: {
  businessName: string;
  code: string;
  total: number;
  fulfillment: Fulfillment;
  paymentMethod: string;
  trackingUrl: string;
}): string {
  return [
    `Hola ${o.businessName} 👋`,
    `Acabo de hacer el pedido *${o.code}* por ${formatMXN(o.total)} (${o.fulfillment === 'delivery' ? 'envío a domicilio' : 'para recoger'}).`,
    `Pago: ${o.paymentMethod}.`,
    `Seguimiento: ${o.trackingUrl}`,
  ].join('\n');
}

/** Mensaje para avisar al cliente desde el panel. */
export function statusMessageToCustomer(o: {
  businessName: string;
  customerName: string;
  code: string;
  fulfillment: Fulfillment;
  status: OrderStatus;
  trackingUrl?: string;
}): string {
  const name = o.customerName.split(' ')[0] || 'hola';
  const link = o.trackingUrl ? `\nSigue tu pedido aquí: ${o.trackingUrl}` : '';
  switch (o.status) {
    case 'confirmed':
      return `Hola ${name}, soy de ${o.businessName}. Confirmamos tu pedido ${o.code} ✅${link}`;
    case 'preparing':
      return `Hola ${name}, tu pedido ${o.code} ya se está preparando 🍹${link}`;
    case 'ready':
      return o.fulfillment === 'pickup'
        ? `Hola ${name}, tu pedido ${o.code} ya está listo para recoger 🎉`
        : `Hola ${name}, tu pedido ${o.code} ya está listo y sale a entrega en un momento 🛵`;
    case 'out_for_delivery':
      return `Hola ${name}, tu pedido ${o.code} va en camino 🛵 Ten tu pago listo si es en efectivo.`;
    case 'completed':
      return `Gracias por tu compra, ${name} 💗 ¡Esperamos verte pronto en ${o.businessName}!`;
    case 'cancelled':
      return `Hola ${name}, tuvimos que cancelar tu pedido ${o.code}. Escríbenos y lo resolvemos 🙏`;
    default:
      return `Hola ${name}, te escribimos de ${o.businessName} sobre tu pedido ${o.code}.${link}`;
  }
}

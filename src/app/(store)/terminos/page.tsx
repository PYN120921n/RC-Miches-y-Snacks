import type { Metadata } from 'next';
import { getSettings } from '@/lib/data';
import { daysSentence } from '@/lib/schedule';
import { formatMXN } from '@/lib/utils';

export const metadata: Metadata = { title: 'Términos y condiciones' };

export default async function TermsPage() {
  const { business, fulfillment, loyalty, ordering } = await getSettings();
  return (
    <article className="mx-auto grid w-full max-w-3xl gap-5 px-4 py-10 [&_h2]:mt-4 [&_h2]:text-2xl [&_ul]:list-disc [&_ul]:pl-6">
      <h1 className="text-4xl font-black">Términos y condiciones</h1>

      <h2 className="font-extrabold">1. Pedidos y precios</h2>
      <p>Los precios están en pesos mexicanos (MXN) e incluyen impuestos. El precio final es el que ves en el resumen antes de confirmar. {business.name} puede cambiar precios y productos sin previo aviso; no afecta a pedidos ya confirmados.</p>

      <h2 className="font-extrabold">2. Pago</h2>
      <ul>
        <li>Transferencia: tu pedido se prepara cuando confirmamos el pago. Indica el número de pedido como concepto y sube tu comprobante.</li>
        <li>Efectivo: se paga al recibir o al recoger el pedido.</li>
        <li>Podemos cancelar pedidos con pagos no confirmados o datos que no se puedan verificar.</li>
      </ul>

      <h2 className="font-extrabold">3. Entregas</h2>
      <p>
        {fulfillment.delivery.enabled ? `Entregamos a domicilio ${daysSentence(fulfillment.delivery.days)} en las zonas indicadas al hacer tu pedido; el costo de envío se muestra antes de confirmar.` : 'Por ahora solo ofrecemos recoger en tienda.'} Los tiempos son estimados. Programa tu pedido con anticipación de al menos {ordering.lead_minutes} minutos.
      </p>

      <h2 className="font-extrabold">4. Bebidas con alcohol</h2>
      <p>La venta de bebidas con alcohol es exclusiva para mayores de 18 años. Podemos solicitar identificación oficial al entregar y negar la entrega si no se acredita la edad.</p>

      <h2 className="font-extrabold">5. Cancelaciones</h2>
      <p>Puedes pedir la cancelación por WhatsApp ({business.phone}) mientras tu pedido no esté en preparación. Si ya se está preparando, podremos negar la cancelación.</p>

      <h2 className="font-extrabold">6. Programa de puntos</h2>
      <ul>
        <li>Ganas 1 punto por cada {formatMXN(loyalty.pesos_per_point)} de productos (sin envío) y se abonan cuando el pedido se completa.</li>
        <li>Los puntos no tienen valor monetario, no son transferibles y solo se canjean por los productos publicados.</li>
        <li>Si se cancela un pedido con canje, los puntos se devuelven. {business.name} puede modificar o terminar el programa avisando en este sitio.</li>
      </ul>

      <h2 className="font-extrabold">7. Contacto</h2>
      <p>Para dudas o aclaraciones: WhatsApp {business.phone}.</p>
    </article>
  );
}

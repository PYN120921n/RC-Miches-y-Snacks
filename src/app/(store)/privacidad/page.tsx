import type { Metadata } from 'next';
import { getSettings } from '@/lib/data';

export const metadata: Metadata = { title: 'Aviso de privacidad' };

export default async function PrivacyPage() {
  const { business } = await getSettings();
  const contact = business.email || `WhatsApp ${business.phone}`;
  return (
    <article className="mx-auto grid w-full max-w-3xl gap-5 px-4 py-10 [&_h2]:mt-4 [&_h2]:text-2xl [&_ul]:list-disc [&_ul]:pl-6">
      <h1 className="text-4xl font-black">Aviso de privacidad</h1>
      <p className="text-ink-soft">Conforme a la Ley Federal de Protección de Datos Personales en Posesión de los Particulares (LFPDPPP).</p>

      <h2 className="font-extrabold">1. Responsable</h2>
      <p>
        {business.name}, con domicilio en {business.address}, {business.city}, es responsable del tratamiento de tus datos personales. Contacto: {contact}.
      </p>

      <h2 className="font-extrabold">2. Datos que recabamos</h2>
      <p>Nombre, teléfono (WhatsApp), correo electrónico, domicilio de entrega y referencias, historial de pedidos, puntos de lealtad y, cuando pagas por transferencia, el comprobante que nos envías.</p>

      <h2 className="font-extrabold">3. Para qué los usamos</h2>
      <ul>
        <li>Recibir, preparar, cobrar y entregar tus pedidos, y avisarte de su estado.</li>
        <li>Administrar tu cuenta y el programa de puntos.</li>
        <li>Atender aclaraciones y cumplir obligaciones legales y fiscales.</li>
        <li>Solo si lo aceptas: enviarte promociones y novedades. Puedes retirar este permiso en Mi cuenta.</li>
      </ul>

      <h2 className="font-extrabold">4. Con quién los compartimos</h2>
      <p>No vendemos tus datos. Usamos proveedores tecnológicos (alojamiento y base de datos) que los procesan por cuenta nuestra y bajo medidas de seguridad. Podemos entregarlos a autoridades cuando la ley lo exija.</p>

      <h2 className="font-extrabold">5. Tus derechos (ARCO)</h2>
      <p>
        Puedes acceder, rectificar, cancelar u oponerte al uso de tus datos. En <strong>Mi cuenta</strong> puedes descargar tus datos, corregirlos y eliminar tu cuenta. También puedes escribirnos a {contact}.
      </p>

      <h2 className="font-extrabold">6. Seguridad</h2>
      <p>Usamos conexiones cifradas, control de acceso por roles y registros de auditoría. Los comprobantes de pago se guardan en almacenamiento privado.</p>

      <h2 className="font-extrabold">7. Cookies y almacenamiento</h2>
      <p>Solo usamos lo indispensable: la sesión de tu cuenta y tu carrito, que se guarda en tu dispositivo. No usamos cookies de publicidad.</p>

      <h2 className="font-extrabold">8. Cambios</h2>
      <p>Si este aviso cambia, lo publicaremos en esta página.</p>
    </article>
  );
}

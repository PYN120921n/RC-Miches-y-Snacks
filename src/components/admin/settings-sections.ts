import type { SettingKey } from '@/lib/settings';

export type FieldType = 'text' | 'textarea' | 'number' | 'toggle' | 'time' | 'tel' | 'url' | 'email' | 'weekdays' | 'weekly' | 'dates' | 'select';


export interface FieldDef {
  path: string;
  label: string;
  type: FieldType;
  help?: string;
  min?: number;
  max?: number;
  step?: number;
  maxLength?: number;
  placeholder?: string;
  wide?: boolean;
  options?: [string, string][];
}

export interface SectionDef {
  key: SettingKey;
  id: string;
  title: string;
  description: string;
  fields: FieldDef[];
}

export const SECTIONS: SectionDef[] = [
  {
    key: 'business',
    id: 'negocio',
    title: 'Datos del negocio',
    description: 'Aparecen en el sitio, el pie de página, los tickets y los mensajes de WhatsApp.',
    fields: [
      { path: 'name', label: 'Nombre del negocio', type: 'text', maxLength: 60 },
      { path: 'tagline', label: 'Lema', type: 'text', maxLength: 120 },
      { path: 'description', label: 'Descripción corta', type: 'textarea', maxLength: 400, wide: true },
      { path: 'phone', label: 'WhatsApp del negocio', type: 'tel', help: '10 dígitos, sin lada internacional.', placeholder: '9911056899' },
      { path: 'email', label: 'Correo de contacto', type: 'email' },
      { path: 'address', label: 'Dirección', type: 'text', maxLength: 160 },
      { path: 'city', label: 'Localidad y estado', type: 'text', maxLength: 80 },
      { path: 'postal_code', label: 'Código postal', type: 'text', maxLength: 10 },
      { path: 'coords', label: 'Ubicación del negocio (latitud, longitud)', type: 'text', maxLength: 40, help: 'En Google Maps mantén presionado tu local y copia los dos números.' },
      { path: 'maps_url', label: 'Enlace de Google Maps', type: 'url', placeholder: 'https://maps.google.com/…' },
      { path: 'instagram', label: 'Instagram (enlace)', type: 'url' },
      { path: 'facebook', label: 'Facebook (enlace)', type: 'url' },
      { path: 'tiktok', label: 'TikTok (enlace)', type: 'url' },
      { path: 'ticket_footer', label: 'Mensaje al pie del ticket', type: 'text', maxLength: 120 },
      { path: 'ticket_width', label: 'Ancho del papel del ticket', type: 'select', options: [['80', '80 mm'], ['58', '58 mm']] },
    ],
  },
  {
    key: 'hours',
    id: 'horario',
    title: 'Horario',
    description: 'Define cuándo se aceptan pedidos. Cada día debe cerrar antes de la medianoche.',
    fields: [
      { path: 'weekly', label: 'Horario semanal', type: 'weekly', wide: true },
      { path: 'closed_dates', label: 'Días de descanso o festivos', type: 'dates', help: 'Esos días no se aceptan pedidos.', wide: true },
      { path: 'timezone', label: 'Zona horaria', type: 'text', help: 'Formato IANA. Yucatán: America/Merida.' },
    ],
  },
  {
    key: 'ordering',
    id: 'pedidos',
    title: 'Reglas de pedidos',
    description: 'Controla cómo y cuándo pueden pedir tus clientes.',
    fields: [
      { path: 'accepting', label: 'Recibir pedidos en línea', type: 'toggle', help: 'Apágalo para pausar todo al instante.' },
      { path: 'pause_message', label: 'Mensaje cuando está en pausa', type: 'text', maxLength: 200, wide: true },
      { path: 'min_order', label: 'Pedido mínimo ($)', type: 'number', min: 0, step: 1 },
      { path: 'lead_minutes', label: 'Tiempo de preparación (min)', type: 'number', min: 0, step: 5, help: 'Anticipación mínima para programar.' },
      { path: 'slot_minutes', label: 'Intervalo de horarios (min)', type: 'number', min: 10, step: 5 },
      { path: 'max_days_ahead', label: 'Días hacia adelante', type: 'number', min: 0, max: 60, help: 'Cuántos días de anticipación se pueden programar.' },
      { path: 'allow_asap', label: 'Permitir «lo antes posible»', type: 'toggle' },
      { path: 'guest_checkout', label: 'Permitir pedir sin cuenta', type: 'toggle', help: 'Si lo apagas, solo piden clientes con cuenta.' },
      { path: 'max_open_orders_per_phone', label: 'Pedidos activos por teléfono', type: 'number', min: 1, max: 50, help: 'Evita pedidos falsos repetidos.' },
      { path: 'transfer_requires_confirmation', label: 'Exigir pago confirmado antes de preparar (transferencia)', type: 'toggle', wide: true },
      { path: 'transfer_expire_minutes', label: 'Cancelar transferencias sin comprobante (minutos)', type: 'number', min: 0, max: 1440, help: '0 = nunca. Libera existencias y puntos.' },
      { path: 'alcohol_delivery', label: 'Permitir envío a domicilio de bebidas con alcohol', type: 'toggle', help: 'Verifica la normativa local de tu municipio.', wide: true },
    ],
  },
  {
    key: 'fulfillment',
    id: 'entrega',
    title: 'Recoger y envío a domicilio',
    description: 'Los costos y mínimos por localidad se configuran en Zonas de envío.',
    fields: [
      { path: 'pickup.enabled', label: 'Recoger en tienda', type: 'toggle' },
      { path: 'pickup.instructions', label: 'Instrucciones para recoger', type: 'text', maxLength: 300, wide: true },
      { path: 'delivery.enabled', label: 'Envío a domicilio', type: 'toggle' },
      { path: 'delivery.days', label: 'Días de entrega', type: 'weekdays', wide: true },
      { path: 'delivery.from', label: 'Entregas desde', type: 'time' },
      { path: 'delivery.to', label: 'Entregas hasta', type: 'time' },
      { path: 'delivery.instructions', label: 'Mensaje sobre los envíos', type: 'text', maxLength: 300, wide: true },
    ],
  },
  {
    key: 'payments',
    id: 'pagos',
    title: 'Métodos de pago',
    description: 'Elige qué formas de pago ofreces y para qué tipo de entrega. Los datos bancarios se capturan abajo.',
    fields: [
      { path: 'transfer.enabled', label: 'Transferencia', type: 'toggle' },
      { path: 'transfer.pickup', label: 'Transferencia al recoger', type: 'toggle' },
      { path: 'transfer.delivery', label: 'Transferencia con envío', type: 'toggle' },
      { path: 'transfer.instructions', label: 'Texto para transferencia', type: 'text', maxLength: 300, wide: true },
      { path: 'cash.enabled', label: 'Efectivo', type: 'toggle' },
      { path: 'cash.pickup', label: 'Efectivo al recoger', type: 'toggle' },
      { path: 'cash.delivery', label: 'Efectivo contra entrega', type: 'toggle' },
      { path: 'cash.instructions', label: 'Texto para efectivo', type: 'text', maxLength: 300, wide: true },
    ],
  },
  {
    key: 'bank_account',
    id: 'banco',
    title: 'Datos bancarios para transferencias',
    description: 'Solo se muestran al cliente después de hacer un pedido con transferencia.',
    fields: [
      { path: 'bank', label: 'Banco', type: 'text', maxLength: 60 },
      { path: 'beneficiary', label: 'A nombre de', type: 'text', maxLength: 100 },
      { path: 'clabe', label: 'CLABE interbancaria', type: 'text', help: '18 dígitos.', maxLength: 18 },
      { path: 'account_number', label: 'Número de cuenta (opcional)', type: 'text', maxLength: 30 },
      { path: 'card_number', label: 'Número de tarjeta para depósito (opcional)', type: 'text', maxLength: 30 },
      { path: 'reference_hint', label: 'Indicación de concepto', type: 'text', maxLength: 200, wide: true },
    ],
  },
  {
    key: 'loyalty',
    id: 'puntos',
    title: 'Programa de puntos',
    description: 'Los premios se eligen en cada producto (Más opciones).',
    fields: [
      { path: 'enabled', label: 'Programa activo', type: 'toggle' },
      { path: 'program_name', label: 'Nombre del programa', type: 'text', maxLength: 40 },
      { path: 'pesos_per_point', label: 'Pesos por cada punto ganado', type: 'number', min: 0.5, step: 0.5, help: 'Ej. 10 = 1 punto por cada $10.' },
      { path: 'welcome_points', label: 'Puntos de bienvenida', type: 'number', min: 0, step: 1 },
      { path: 'max_rewards_per_order', label: 'Premios máximos por pedido', type: 'number', min: 1, max: 50 },
    ],
  },
  {
    key: 'appearance',
    id: 'portada',
    title: 'Portada y avisos',
    description: 'Textos del inicio y un aviso opcional en la parte superior de todo el sitio.',
    fields: [
      { path: 'hero_title', label: 'Título de la portada', type: 'text', maxLength: 120, wide: true },
      { path: 'hero_subtitle', label: 'Subtítulo', type: 'text', maxLength: 240, wide: true },
      { path: 'announcement_enabled', label: 'Mostrar aviso superior', type: 'toggle' },
      { path: 'announcement_text', label: 'Texto del aviso', type: 'text', maxLength: 200, wide: true },
    ],
  },
];

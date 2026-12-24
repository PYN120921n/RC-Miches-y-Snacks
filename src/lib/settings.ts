import { z } from 'zod';

// ───────── Tipos de la configuración (tabla public.settings: clave → JSON) ─────────
export type DayHours = { open: boolean; from: string; to: string };

export interface BusinessSettings {
  name: string;
  tagline: string;
  ticket_footer: string;
  ticket_width: string;
  description: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  postal_code: string;
  coords: string;
  maps_url: string;
  instagram: string;
  facebook: string;
  tiktok: string;
}
export interface HoursSettings {
  timezone: string;
  weekly: Record<string, DayHours>;
  closed_dates: string[];
}
export interface OrderingSettings {
  accepting: boolean;
  pause_message: string;
  min_order: number;
  lead_minutes: number;
  slot_minutes: number;
  max_days_ahead: number;
  allow_asap: boolean;
  guest_checkout: boolean;
  max_open_orders_per_phone: number;
  transfer_requires_confirmation: boolean;
  transfer_expire_minutes: number;
  alcohol_delivery: boolean;
}
export interface FulfillmentSettings {
  pickup: { enabled: boolean; instructions: string };
  delivery: { enabled: boolean; days: number[]; from: string; to: string; instructions: string };
}
export interface PaymentMethodSettings {
  enabled: boolean;
  pickup: boolean;
  delivery: boolean;
  instructions: string;
}
export interface PaymentsSettings {
  transfer: PaymentMethodSettings;
  cash: PaymentMethodSettings;
  card: PaymentMethodSettings;
}
export interface BankSettings {
  bank: string;
  beneficiary: string;
  clabe: string;
  account_number: string;
  card_number: string;
  reference_hint: string;
}
export interface LoyaltySettings {
  enabled: boolean;
  program_name: string;
  pesos_per_point: number;
  welcome_points: number;
  max_rewards_per_order: number;
}
export interface AppearanceSettings {
  announcement_enabled: boolean;
  announcement_text: string;
  default_theme: string;
  hero_title: string;
  hero_subtitle: string;
}

export interface FullSettings {
  business: BusinessSettings;
  hours: HoursSettings;
  ordering: OrderingSettings;
  fulfillment: FulfillmentSettings;
  payments: PaymentsSettings;
  bank_account: BankSettings;
  loyalty: LoyaltySettings;
  appearance: AppearanceSettings;
}
export type SettingKey = keyof FullSettings;

export const SETTING_KEYS: SettingKey[] = [
  'business', 'hours', 'ordering', 'fulfillment', 'payments', 'bank_account', 'loyalty', 'appearance',
];
/** Claves que NO se exponen al público (solo personal). */
export const PRIVATE_KEYS: SettingKey[] = ['bank_account'];

const day = (open = true): DayHours => ({ open, from: '12:00', to: '20:00' });

/** Valores por defecto (deben coincidir con la migración 0003). */
export const DEFAULT_SETTINGS: FullSettings = {
  business: {
    name: 'RC Miches y Antojitos',
    tagline: 'Compra fácil, rápido y seguro',
    ticket_footer: '¡Gracias por tu compra!',
    ticket_width: '80',
    description:
      'Micheladas de tamarindo y frutos rojos, Sabritas preparadas, frutas con chamoy, charritos y gomitas. Preparados al momento en Tixkuncheil, Yucatán.',
    phone: '9911056899',
    email: '',
    address: 'Calle 20 x 19 y 21, tienda Los 2 Hermanos, frente al parque',
    city: 'Tixkuncheil, Baca, Yucatán',
    postal_code: '97452',
    coords: '21.0799, -89.3976',
    maps_url: '',
    instagram: '',
    facebook: '',
    tiktok: '',
  },
  hours: {
    timezone: 'America/Merida',
    weekly: { '0': day(), '1': day(), '2': day(), '3': day(), '4': day(), '5': day(), '6': day() },
    closed_dates: [],
  },
  ordering: {
    accepting: true,
    pause_message: 'Por ahora no estamos recibiendo pedidos. ¡Vuelve pronto!',
    min_order: 0,
    lead_minutes: 30,
    slot_minutes: 30,
    max_days_ahead: 7,
    allow_asap: true,
    guest_checkout: true,
    max_open_orders_per_phone: 3,
    transfer_requires_confirmation: true,
    transfer_expire_minutes: 0,
    alcohol_delivery: true,
  },
  fulfillment: {
    pickup: { enabled: true, instructions: 'Recoge tu pedido en la tienda. Te avisamos por WhatsApp cuando esté listo.' },
    delivery: {
      enabled: true,
      days: [6, 0],
      from: '12:00',
      to: '20:00',
      instructions: 'Entregamos a domicilio los fines de semana en las zonas disponibles.',
    },
  },
  payments: {
    transfer: {
      enabled: true,
      pickup: true,
      delivery: true,
      instructions: 'Haz tu transferencia y sube tu comprobante. Preparamos tu pedido en cuanto confirmemos el pago.',
    },
    cash: {
      enabled: true,
      pickup: true,
      delivery: true,
      instructions: 'Paga en efectivo al recibir o al recoger tu pedido. Si necesitas cambio, dinos con cuánto pagarás.',
    },
    card: { enabled: false, pickup: false, delivery: false, instructions: '' },
  },
  bank_account: {
    bank: '',
    beneficiary: '',
    clabe: '',
    account_number: '',
    card_number: '',
    reference_hint: 'Usa el número de tu pedido como concepto de pago.',
  },
  loyalty: { enabled: true, program_name: 'Puntos RC', pesos_per_point: 10, welcome_points: 10, max_rewards_per_order: 3 },
  appearance: {
    announcement_enabled: false,
    announcement_text: '',
    default_theme: 'rc-claro',
    hero_title: 'Micheladas, fruta con chamoy y todos tus antojitos',
    hero_subtitle: 'Pide en línea, recoge en tienda o recibe en tu casa. Paga con transferencia o en efectivo.',
  },
};

// ───────── Lectura: la base de datos se mezcla sobre los valores por defecto ─────────
function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
function deepMerge<T>(base: T, over: unknown): T {
  if (over === undefined || over === null) return base;
  if (isObj(base) && isObj(over)) {
    const out: Record<string, unknown> = { ...base };
    for (const k of Object.keys(over)) {
      out[k] = k in base ? deepMerge((base as Record<string, unknown>)[k], over[k]) : over[k];
    }
    return out as T;
  }
  return typeof over === typeof base && Array.isArray(over) === Array.isArray(base) ? (over as T) : base;
}

export function mergeSettings(rows: { key: string; value: unknown }[]): FullSettings {
  const out = {} as Record<string, unknown>;
  for (const key of SETTING_KEYS) {
    out[key] = deepMerge(DEFAULT_SETTINGS[key], rows.find((r) => r.key === key)?.value);
  }
  return out as unknown as FullSettings;
}

/** Quita lo privado antes de enviarlo a componentes de cliente. */
export function publicSettings(s: FullSettings): Omit<FullSettings, 'bank_account'> {
  const rest: Partial<FullSettings> = { ...s };
  delete rest.bank_account;
  return rest as Omit<FullSettings, 'bank_account'>;
}

// ───────── Escritura: validación estricta ─────────
const text = (max: number) => z.string().trim().max(max);
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Usa el formato HH:MM');
const dayHours = z
  .object({ open: z.boolean(), from: hhmm, to: hhmm })
  .refine((d) => !d.open || d.from < d.to, { message: 'El cierre debe ser después de la apertura' });
const url = z
  .string()
  .trim()
  .max(300)
  .refine((v) => v === '' || /^https?:\/\/\S+$/.test(v), 'Debe empezar con http:// o https://');
const int = (min: number, max: number) => z.number().int().min(min).max(max);
const methodSchema = z.object({ enabled: z.boolean(), pickup: z.boolean(), delivery: z.boolean(), instructions: text(300) });

const weeklyShape = Object.fromEntries(['0', '1', '2', '3', '4', '5', '6'].map((k) => [k, dayHours]));

export const settingSchemas: Record<SettingKey, z.ZodType> = {
  business: z.object({
    name: text(60).min(2, 'Escribe el nombre del negocio'),
    tagline: text(120),
    ticket_footer: text(120).default('¡Gracias por tu compra!'),
    ticket_width: z.enum(['58', '80']).default('80'),
    description: text(400),
    phone: z.string().trim().regex(/^\d{10}$/, 'El teléfono debe tener 10 dígitos'),
    email: z.string().trim().max(120).refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Correo no válido'),
    address: text(160),
    city: text(80),
    postal_code: z.string().trim().max(10).default('97452'),
    coords: z.string().trim().regex(/^-?\d{1,2}(\.\d+)?,\s*-?\d{1,3}(\.\d+)?$/, 'Usa el formato 21.0799, -89.3976').default('21.0799, -89.3976'),
    maps_url: url,
    instagram: url,
    facebook: url,
    tiktok: url,
  }),
  hours: z.object({
    timezone: text(60).min(3),
    weekly: z.object(weeklyShape),
    closed_dates: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).max(200),
  }),
  ordering: z.object({
    accepting: z.boolean(),
    pause_message: text(200),
    min_order: z.number().min(0).max(100000),
    lead_minutes: int(0, 1440),
    slot_minutes: int(10, 240),
    max_days_ahead: int(0, 60),
    allow_asap: z.boolean(),
    guest_checkout: z.boolean(),
    max_open_orders_per_phone: int(1, 50),
    transfer_requires_confirmation: z.boolean(),
    transfer_expire_minutes: int(0, 1440),
    alcohol_delivery: z.boolean(),
  }),
  fulfillment: z.object({
    pickup: z.object({ enabled: z.boolean(), instructions: text(300) }),
    delivery: z.object({
      enabled: z.boolean(),
      days: z.array(int(0, 6)).max(7),
      from: hhmm,
      to: hhmm,
      instructions: text(300),
    }),
  }),
  payments: z.object({ transfer: methodSchema, cash: methodSchema, card: methodSchema }),
  bank_account: z.object({
    bank: text(60),
    beneficiary: text(100),
    clabe: z.string().trim().refine((v) => v === '' || /^\d{18}$/.test(v), 'La CLABE debe tener 18 dígitos'),
    account_number: z.string().trim().max(30),
    card_number: z.string().trim().max(30),
    reference_hint: text(200),
  }),
  loyalty: z.object({
    enabled: z.boolean(),
    program_name: text(40).min(2),
    pesos_per_point: z.number().min(0.5).max(10000),
    welcome_points: int(0, 100000),
    max_rewards_per_order: int(1, 50),
  }),
  appearance: z.object({
    announcement_enabled: z.boolean(),
    announcement_text: text(200),
    default_theme: z.enum(['rc-claro', 'rc-oscuro', 'claro', 'oscuro', 'auto']).default('rc-claro'),
    hero_title: text(120).min(2),
    hero_subtitle: text(240),
  }),
};

export function validateSetting(key: SettingKey, value: unknown): { ok: true; value: unknown } | { ok: false; error: string } {
  const parsed = settingSchemas[key].safeParse(value);
  if (parsed.success) return { ok: true, value: parsed.data };
  const issue = parsed.error.issues[0];
  const where = issue?.path?.length ? issue.path.join(' › ') : key;
  return { ok: false, error: `Revisa «${where}»: ${issue?.message ?? 'valor no válido'}` };
}

export type PublicSettings = Omit<FullSettings, 'bank_account'>;

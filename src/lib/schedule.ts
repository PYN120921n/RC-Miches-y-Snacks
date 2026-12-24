import type { FullSettings } from './settings';
import type { DeliveryZone, Fulfillment } from './types';
import { formatClock } from './utils';

type ScheduleSettings = Pick<FullSettings, 'hours' | 'ordering' | 'fulfillment'>;

export interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  dow: number; // 0 = domingo … 6 = sábado
}

/** Fecha y hora "de pared" de un instante en una zona horaria IANA. */
export function zonedParts(date: Date, timeZone: string): ZonedParts {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '0';
  const dows: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return {
    year: Number(get('year')),
    month: Number(get('month')),
    day: Number(get('day')),
    hour: Number(get('hour')) % 24,
    minute: Number(get('minute')),
    dow: dows[get('weekday')] ?? 0,
  };
}

function tzOffsetMinutes(date: Date, timeZone: string): number {
  const p = zonedParts(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  const real = Math.floor(date.getTime() / 60000) * 60000;
  return (asUtc - real) / 60000;
}

/** Convierte una hora "de pared" en una zona horaria a un instante UTC. */
export function zonedToUtc(year: number, month: number, day: number, hour: number, minute: number, timeZone: string): Date {
  const guess = Date.UTC(year, month - 1, day, hour, minute);
  const off = tzOffsetMinutes(new Date(guess), timeZone);
  return new Date(guess - off * 60000);
}

export const toMin = (hhmm: string): number => {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};
export const ymd = (y: number, m: number, d: number): string =>
  `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

// ───────── Reglas (espejo de public.is_open_at / public.delivery_ok_at en SQL) ─────────
export function isOpenAt(settings: ScheduleSettings, at: Date): boolean {
  const p = zonedParts(at, settings.hours.timezone);
  const day = settings.hours.weekly[String(p.dow)];
  if (!day?.open) return false;
  if (settings.hours.closed_dates.includes(ymd(p.year, p.month, p.day))) return false;
  const mins = p.hour * 60 + p.minute;
  return mins >= toMin(day.from) && mins < toMin(day.to);
}

function zoneDays(settings: ScheduleSettings, zone: DeliveryZone | null): number[] {
  return zone && zone.days && zone.days.length > 0 ? zone.days : settings.fulfillment.delivery.days;
}

export function deliveryAllowedAt(settings: ScheduleSettings, zone: DeliveryZone | null, at: Date): boolean {
  const d = settings.fulfillment.delivery;
  if (!d.enabled) return false;
  const p = zonedParts(at, settings.hours.timezone);
  if (!zoneDays(settings, zone).includes(p.dow)) return false;
  const mins = p.hour * 60 + p.minute;
  return mins >= toMin(d.from) && mins < toMin(d.to);
}

export function asapAvailable(
  settings: ScheduleSettings,
  fulfillment: Fulfillment,
  zone: DeliveryZone | null,
  now: Date = new Date(),
): boolean {
  if (!settings.ordering.accepting || !settings.ordering.allow_asap) return false;
  if (!isOpenAt(settings, now)) return false;
  return fulfillment === 'delivery' ? deliveryAllowedAt(settings, zone, now) : true;
}

// ───────── Horarios para programar ─────────
export interface Slot {
  value: string; // ISO 8601 (UTC)
  label: string;
}
export interface SlotDay {
  date: string; // YYYY-MM-DD
  label: string;
  slots: Slot[];
}

function dayLabel(y: number, m: number, d: number, offset: number): string {
  const base = new Intl.DateTimeFormat('es-MX', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(
    new Date(Date.UTC(y, m - 1, d, 12)),
  );
  const cap = base.charAt(0).toUpperCase() + base.slice(1);
  if (offset === 0) return `Hoy, ${base}`;
  if (offset === 1) return `Mañana, ${base}`;
  return cap;
}

export function getSlotDays(opts: {
  settings: ScheduleSettings;
  fulfillment: Fulfillment;
  zone: DeliveryZone | null;
  now?: Date;
}): SlotDay[] {
  const { settings, fulfillment, zone } = opts;
  const now = opts.now ?? new Date();
  const tz = settings.hours.timezone;
  const step = Math.max(settings.ordering.slot_minutes, 5);
  const earliest = now.getTime() + settings.ordering.lead_minutes * 60_000;
  const today = zonedParts(now, tz);
  const out: SlotDay[] = [];

  for (let offset = 0; offset <= settings.ordering.max_days_ahead; offset++) {
    const base = new Date(Date.UTC(today.year, today.month - 1, today.day + offset));
    const y = base.getUTCFullYear();
    const m = base.getUTCMonth() + 1;
    const d = base.getUTCDate();
    const dow = base.getUTCDay();
    const dateStr = ymd(y, m, d);
    const cfg = settings.hours.weekly[String(dow)];
    if (!cfg?.open || settings.hours.closed_dates.includes(dateStr)) continue;

    let from = toMin(cfg.from);
    let to = toMin(cfg.to);
    if (fulfillment === 'delivery') {
      const dc = settings.fulfillment.delivery;
      if (!dc.enabled || !zoneDays(settings, zone).includes(dow)) continue;
      from = Math.max(from, toMin(dc.from));
      to = Math.min(to, toMin(dc.to));
    }

    const slots: Slot[] = [];
    for (let t = from; t + step <= to; t += step) {
      const at = zonedToUtc(y, m, d, Math.floor(t / 60), t % 60, tz);
      if (at.getTime() < earliest) continue;
      slots.push({ value: at.toISOString(), label: formatClock(at, tz) });
    }
    if (slots.length) out.push({ date: dateStr, label: dayLabel(y, m, d, offset), slots });
  }
  return out;
}

/** Validación de la hora elegida (el servidor la repite antes de crear el pedido). */
export function validateSchedule(opts: {
  settings: ScheduleSettings;
  fulfillment: Fulfillment;
  zone: DeliveryZone | null;
  scheduledFor: string | null;
  now?: Date;
}): string | null {
  const { settings, fulfillment, zone, scheduledFor } = opts;
  const now = opts.now ?? new Date();
  if (!scheduledFor) {
    if (!settings.ordering.allow_asap) return 'Elige el día y la hora de tu pedido.';
    if (!isOpenAt(settings, now)) return 'Ahora estamos cerrados. Programa tu pedido para cuando abramos.';
    if (fulfillment === 'delivery' && !deliveryAllowedAt(settings, zone, now)) {
      return 'Hoy no hacemos envíos a esta hora. Programa tu pedido para un día de entrega.';
    }
    return null;
  }
  const at = new Date(scheduledFor);
  if (Number.isNaN(at.getTime())) return 'La fecha elegida no es válida.';
  const minAt = now.getTime() + Math.max(settings.ordering.lead_minutes - 5, 0) * 60_000;
  if (at.getTime() < minAt) return 'Elige un horario con un poco más de anticipación.';
  if (at.getTime() > now.getTime() + settings.ordering.max_days_ahead * 86_400_000) return 'Ese horario queda demasiado lejos.';
  if (!isOpenAt(settings, at)) return 'Estamos cerrados en ese horario.';
  if (fulfillment === 'delivery' && !deliveryAllowedAt(settings, zone, at)) return 'No hacemos envíos en ese día u horario.';
  return null;
}

// ───────── Estado de la tienda (encabezado e inicio) ─────────
export interface StoreStatus {
  open: boolean;
  accepting: boolean;
  text: string;
}

export function getStoreStatus(settings: ScheduleSettings, now: Date = new Date()): StoreStatus {
  const tz = settings.hours.timezone;
  const accepting = settings.ordering.accepting;
  if (!accepting) return { open: false, accepting, text: 'Pedidos en pausa por ahora' };

  const p = zonedParts(now, tz);
  const mins = p.hour * 60 + p.minute;
  const today = settings.hours.weekly[String(p.dow)];
  const todayClosed = settings.hours.closed_dates.includes(ymd(p.year, p.month, p.day));

  if (today?.open && !todayClosed && mins >= toMin(today.from) && mins < toMin(today.to)) {
    const closeAt = zonedToUtc(p.year, p.month, p.day, Math.floor(toMin(today.to) / 60), toMin(today.to) % 60, tz);
    return { open: true, accepting, text: `Abierto hasta las ${formatClock(closeAt, tz)}` };
  }

  const dayNames = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  for (let offset = 0; offset <= 8; offset++) {
    const base = new Date(Date.UTC(p.year, p.month - 1, p.day + offset));
    const dow = base.getUTCDay();
    const cfg = settings.hours.weekly[String(dow)];
    const dateStr = ymd(base.getUTCFullYear(), base.getUTCMonth() + 1, base.getUTCDate());
    if (!cfg?.open || settings.hours.closed_dates.includes(dateStr)) continue;
    if (offset === 0 && mins >= toMin(cfg.from)) continue;
    const openAt = zonedToUtc(base.getUTCFullYear(), base.getUTCMonth() + 1, base.getUTCDate(), Math.floor(toMin(cfg.from) / 60), toMin(cfg.from) % 60, tz);
    const when = offset === 0 ? 'hoy' : offset === 1 ? 'mañana' : `el ${dayNames[dow]}`;
    return { open: false, accepting, text: `Cerrado ahora. Abrimos ${when} a las ${formatClock(openAt, tz)}` };
  }
  return { open: false, accepting, text: 'Cerrado por ahora' };
}

// ───────── Presentación de horarios ─────────
export const DAY_NAMES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

export function to12h(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const suffix = (h || 0) >= 12 ? 'p. m.' : 'a. m.';
  const hh = (h || 0) % 12 === 0 ? 12 : (h || 0) % 12;
  return `${hh}:${String(m || 0).padStart(2, '0')} ${suffix}`;
}

/** Horario semanal listo para mostrar (lunes a domingo). */
export function weeklyHoursRows(hours: FullSettings['hours']): { day: string; text: string; open: boolean }[] {
  return [1, 2, 3, 4, 5, 6, 0].map((dow) => {
    const d = hours.weekly[String(dow)];
    return d?.open
      ? { day: DAY_NAMES[dow], text: `${to12h(d.from)} a ${to12h(d.to)}`, open: true }
      : { day: DAY_NAMES[dow], text: 'Cerrado', open: false };
  });
}

/** "sábados y domingos" a partir de [6, 0]. */
export function daysSentence(days: number[]): string {
  const order = [1, 2, 3, 4, 5, 6, 0].filter((d) => days.includes(d));
  const names = order.map((d) => `${DAY_NAMES[d].toLowerCase()}s`.replace('miércoless', 'miércoles').replace('sábadoss', 'sábados'));
  if (names.length === 0) return 'sin días de envío';
  if (names.length === 1) return names[0];
  return `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
}

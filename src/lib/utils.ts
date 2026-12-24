import { clsx, type ClassValue } from 'clsx';

export const DEFAULT_TZ = 'America/Merida';

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

// ───────── Dinero (MXN · ISO 4217) ─────────
const mxn0 = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', minimumFractionDigits: 0, maximumFractionDigits: 0 });
const mxn2 = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** $65 si es entero, $65.50 si tiene centavos. */
export function formatMXN(value: number | string | null | undefined): string {
  const v = Number(value) || 0;
  return Number.isInteger(v) ? mxn0.format(v) : mxn2.format(v);
}
/** Siempre con centavos (tickets, reportes). */
export function formatMXN2(value: number | string | null | undefined): string {
  return mxn2.format(Number(value) || 0);
}
export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

// ───────── Teléfono (México, 10 dígitos) ─────────
export function normalizePhone(input: string | null | undefined): string {
  let d = (input ?? '').replace(/\D/g, '');
  if (d.length === 13 && d.startsWith('521')) d = d.slice(3);
  else if (d.length === 12 && d.startsWith('52')) d = d.slice(2);
  return d;
}
export function isValidPhone(d: string): boolean {
  return /^\d{10}$/.test(d);
}
export function formatPhone(input: string | null | undefined): string {
  const p = normalizePhone(input);
  return p.length === 10 ? `${p.slice(0, 3)} ${p.slice(3, 6)} ${p.slice(6)}` : (input ?? '');
}

// ───────── Texto ─────────
export function normalizeText(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}
export function slugify(s: string): string {
  return normalizeText(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
}
export function pluralize(n: number, one: string, many: string): string {
  return n === 1 ? one : many;
}

// ───────── Validaciones ─────────
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isUuid(s: unknown): s is string {
  return typeof s === 'string' && UUID_RE.test(s);
}
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Evita redirecciones abiertas: solo rutas internas. */
export function safeNext(next: string | null | undefined, fallback = '/'): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes('\\') || [...next].some((c) => c < ' ')) return fallback;
  return next;
}

// ───────── Fechas (ISO 8601 en datos; formato local solo al mostrar) ─────────
export function formatDateTime(iso: string | Date, tz = DEFAULT_TZ): string {
  return new Intl.DateTimeFormat('es-MX', { timeZone: tz, dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
}
export function formatDate(iso: string | Date, tz = DEFAULT_TZ): string {
  return new Intl.DateTimeFormat('es-MX', { timeZone: tz, dateStyle: 'medium' }).format(new Date(iso));
}
export function formatClock(iso: string | Date, tz = DEFAULT_TZ): string {
  return new Intl.DateTimeFormat('es-MX', { timeZone: tz, hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(iso));
}

// ───────── Imágenes de productos (bucket público de Supabase Storage) ─────────
export function productImageUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return base ? `${base}/storage/v1/object/public/product-images/${path}` : null;
}

export const avatarUrl = (path?: string | null) =>
  path ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/avatars/${path}` : null;

/** Valida el dígito de control de una CLABE (18 dígitos). */
export const isValidClabe = (c: string) =>
  /^\d{18}$/.test(c) &&
  (10 - ([...c.slice(0, 17)].reduce((s, d, i) => s + ((Number(d) * [3, 7, 1][i % 3]) % 10), 0) % 10)) % 10 === Number(c[17]);

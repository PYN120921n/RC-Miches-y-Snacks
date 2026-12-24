import { zonedParts, zonedToUtc, ymd } from './schedule';

export type RangeKey = 'hoy' | '7d' | '30d' | 'mes' | 'custom';

export interface ReportRange {
  key: RangeKey;
  from: string; // YYYY-MM-DD (hora local del negocio)
  to: string; // YYYY-MM-DD (incluido)
  fromIso: string;
  toIso: string; // exclusivo
}

function shift(y: number, m: number, d: number, days: number) {
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
}
const parseYmd = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return { y, m, d };
};

/** Rango de fechas del reporte en la zona horaria del negocio. */
export function resolveRange(key: string | undefined, fromQ: string | undefined, toQ: string | undefined, tz: string, now = new Date()): ReportRange {
  const t = zonedParts(now, tz);
  let from = { y: t.year, m: t.month, d: t.day };
  let to = { ...from };
  let k: RangeKey = 'hoy';
  if (key === '7d') {
    k = '7d';
    from = shift(t.year, t.month, t.day, -6);
  } else if (key === '30d') {
    k = '30d';
    from = shift(t.year, t.month, t.day, -29);
  } else if (key === 'mes') {
    k = 'mes';
    from = { y: t.year, m: t.month, d: 1 };
  } else if (key === 'custom' && fromQ && toQ && /^\d{4}-\d{2}-\d{2}$/.test(fromQ) && /^\d{4}-\d{2}-\d{2}$/.test(toQ) && fromQ <= toQ) {
    k = 'custom';
    from = parseYmd(fromQ);
    to = parseYmd(toQ);
  }
  const next = shift(to.y, to.m, to.d, 1);
  return {
    key: k,
    from: ymd(from.y, from.m, from.d),
    to: ymd(to.y, to.m, to.d),
    fromIso: zonedToUtc(from.y, from.m, from.d, 0, 0, tz).toISOString(),
    toIso: zonedToUtc(next.y, next.m, next.d, 0, 0, tz).toISOString(),
  };
}

/** Evita inyección de fórmulas al abrir el CSV en Excel o Sheets. */
export function csvCell(v: unknown): string {
  let s = v === null || v === undefined ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

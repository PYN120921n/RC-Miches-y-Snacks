import { NextResponse, type NextRequest } from 'next/server';
import { getAdmin } from '@/lib/auth';
import { getSettings } from '@/lib/data';
import { csvCell, resolveRange } from '@/lib/reports';
import { createClient } from '@/lib/supabase/server';

/** Exporta los pedidos del periodo a CSV (UTF-8 con BOM para Excel). Solo administración. */
export async function GET(request: NextRequest) {
  const admin = await getAdmin();
  if (!admin) return NextResponse.json({ error: 'No autorizado' }, { status: 403 });

  const sp = request.nextUrl.searchParams;
  const settings = await getSettings();
  const range = resolveRange(sp.get('r') ?? undefined, sp.get('from') ?? undefined, sp.get('to') ?? undefined, settings.hours.timezone);

  const supabase = await createClient();
  const { data } = await supabase
    .from('orders')
    .select('code, created_at, status, channel, fulfillment, payment_method, payment_status, customer_name, customer_phone, zone_name, subtotal, delivery_fee, discount, total, points_earned, points_redeemed')
    .gte('created_at', range.fromIso)
    .lt('created_at', range.toIso)
    .order('created_at')
    .limit(10000);

  const header = ['Pedido', 'Fecha (ISO 8601)', 'Estado', 'Canal', 'Entrega', 'Método de pago', 'Estado de pago', 'Cliente', 'Teléfono', 'Zona', 'Subtotal', 'Envío', 'Descuento', 'Total', 'Puntos ganados', 'Puntos canjeados'];
  const rows = ((data ?? []) as Record<string, unknown>[]).map((o) =>
    [o.code, o.created_at, o.status, o.channel, o.fulfillment, o.payment_method, o.payment_status, o.customer_name, o.customer_phone, o.zone_name, o.subtotal, o.delivery_fee, o.discount, o.total, o.points_earned, o.points_redeemed].map(csvCell).join(','),
  );
  const body = `\uFEFF${[header.map(csvCell).join(','), ...rows].join('\r\n')}\r\n`;

  return new NextResponse(body, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="pedidos-${range.from}_a_${range.to}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}

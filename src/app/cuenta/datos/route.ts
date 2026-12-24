import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

/** Derecho de acceso (LFPDPPP · ARCO): descarga de los datos personales de la cuenta en JSON. */
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'No autenticado' }, { status: 401 });

  const [profile, orders, ledger] = await Promise.all([
    supabase.from('profiles').select('full_name, phone, points_balance, default_address, marketing_opt_in, created_at').eq('id', user.id).maybeSingle(),
    supabase
      .from('orders')
      .select('code, status, fulfillment, payment_method, payment_status, total, created_at, notes, order_items(name, quantity, unit_price, options)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
    supabase.from('loyalty_ledger').select('delta, reason, note, created_at').eq('user_id', user.id).order('created_at', { ascending: false }),
  ]);

  const body = JSON.stringify(
    { exportado_el: new Date().toISOString(), correo: user.email, perfil: profile.data, pedidos: orders.data ?? [], puntos: ledger.data ?? [] },
    null,
    2,
  );
  return new NextResponse(body, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': 'attachment; filename="mis-datos-rc.json"',
      'Cache-Control': 'no-store',
    },
  });
}

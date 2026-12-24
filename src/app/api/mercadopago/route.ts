import { notifyOrder, notifyStaff } from '@/lib/push';
import { createServiceClient } from '@/lib/supabase/service';

/** Aviso de Mercado Pago. No se confía en lo recibido: el pago se consulta en su API. */
export async function POST(req: Request) {
  const key = process.env.MERCADOPAGO_ACCESS_TOKEN;
  const url = new URL(req.url);
  const body = await req.json().catch(() => null);
  const id = String(url.searchParams.get('data.id') ?? body?.data?.id ?? '');
  const type = url.searchParams.get('type') ?? body?.type;
  if (!key || type !== 'payment' || !/^\d+$/.test(id)) return new Response('ok');
  const res = await fetch(`https://api.mercadopago.com/v1/payments/${id}`, { headers: { Authorization: `Bearer ${key}` } });
  if (!res.ok) return new Response('retry', { status: 502 });
  const pay = await res.json();
  if (pay.status !== 'approved' || pay.currency_id !== 'MXN') return new Response('ok');

  const db = createServiceClient();
  const { data: o } = await db.from('orders').select('id, code, total, status, payment_status').eq('id', pay.external_reference).maybeSingle();
  if (!o || o.payment_status === 'paid' || Number(pay.transaction_amount) < Number(o.total)) return new Response('ok');
  if (o.status === 'cancelled') {
    await notifyStaff(`Pagaron ${o.code}, que está cancelado: revisa y devuelve el dinero`, `/admin/pedidos/${o.id}`);
    return new Response('ok');
  }
  const status = o.status === 'pending' ? 'confirmed' : o.status;
  const done = await db.from('orders').update({ payment_status: 'paid', paid_at: new Date().toISOString(), status }).eq('id', o.id).neq('payment_status', 'paid').select('id');
  if (done.error) return new Response('retry', { status: 500 });
  if (done.data.length) {
    await db.from('order_events').insert({ order_id: o.id, status, note: `Pago en línea aprobado (Mercado Pago ${id})` });
    await Promise.all([notifyStaff(`Pago recibido: ${o.code}`, `/admin/pedidos/${o.id}`), notifyOrder(o.id)]);
  }
  return new Response('ok');
}

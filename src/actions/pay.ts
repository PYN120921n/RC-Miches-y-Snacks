'use server';

import { redirect } from 'next/navigation';
import { SITE_URL } from '@/lib/env';
import { createServiceClient } from '@/lib/supabase/service';

export async function payOnline(fd: FormData) {
  const code = String(fd.get('code'));
  const token = String(fd.get('token'));
  const key = process.env.MERCADOPAGO_ACCESS_TOKEN;
  const back = `${SITE_URL}/pedido/${encodeURIComponent(code)}?t=${encodeURIComponent(token)}`;
  const { data: o } = await createServiceClient().from('orders').select('id, code, total, status, payment_status').eq('code', code).eq('tracking_token', token).maybeSingle();
  if (!key || !o || o.payment_status === 'paid' || o.status === 'cancelled') redirect(back);
  const res = await fetch('https://api.mercadopago.com/checkout/preferences', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      items: [{ title: `Pedido ${o.code}`, quantity: 1, currency_id: 'MXN', unit_price: Number(o.total) }],
      external_reference: o.id,
      notification_url: `${SITE_URL}/api/mercadopago`,
      back_urls: { success: back, pending: back, failure: back },
      auto_return: 'approved',
    }),
  });
  const pref = res.ok ? await res.json() : null;
  if (!pref) console.error('[mercadopago]', res.status);
  redirect(pref?.init_point ?? back);
}

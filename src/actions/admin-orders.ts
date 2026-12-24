'use server';

import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { getStaff } from '@/lib/auth';
import { dbMessage } from '@/lib/errors';
import { notifyOrder } from '@/lib/push';
import { UUID_RE, isValidPhone, normalizePhone } from '@/lib/utils';
import type { ActionResult, OrderStatus, PosCustomer, Quote } from '@/lib/types';

const DENIED: ActionResult = { ok: false, message: 'No tienes permiso para hacer esto.' };

export async function changeOrderStatus(orderId: string, status: OrderStatus, note?: string): Promise<ActionResult> {
  if (!UUID_RE.test(orderId)) return { ok: false, message: 'Pedido no válido.' };
  if (!(await getStaff())) return DENIED;
  const supabase = await createClient();
  const { error } = await supabase.rpc('set_order_status', { p_order: orderId, p_status: status, p_note: note?.trim() || null });
  if (error) return { ok: false, message: dbMessage(error) };
  revalidatePath('/admin', 'layout');
  after(() => notifyOrder(orderId));
  return { ok: true, message: 'Pedido actualizado.' };
}

/** Confirma el pago ('paid') o rechaza el comprobante ('pending', con motivo). */
export async function changePaymentStatus(orderId: string, status: 'paid' | 'pending', note?: string): Promise<ActionResult> {
  if (!UUID_RE.test(orderId)) return { ok: false, message: 'Pedido no válido.' };
  if (!(await getStaff())) return DENIED;
  const supabase = await createClient();
  const { data: before } = await supabase.from('orders').select('payment_proof_path').eq('id', orderId).maybeSingle();
  const { error } = await supabase.rpc('set_payment_status', { p_order: orderId, p_status: status, p_note: note?.trim() || null });
  if (error) return { ok: false, message: dbMessage(error) };
  if (status === 'pending' && before?.payment_proof_path) {
    await createServiceClient().storage.from('payment-proofs').remove([before.payment_proof_path]);
  }
  revalidatePath('/admin', 'layout');
  after(() => notifyOrder(orderId, status === 'paid' ? 'Confirmamos tu pago.' : 'No pudimos validar tu comprobante. Sube otro.'));
  return { ok: true, message: status === 'paid' ? 'Pago confirmado.' : 'Comprobante rechazado.' };
}

// ───────── Mostrador (POS) ─────────
const lineSchema = z.object({
  productId: z.string().regex(UUID_RE),
  quantity: z.number().int().min(1).max(50),
  optionIds: z.array(z.string().regex(UUID_RE)).max(40),
  notes: z.string().max(200).optional(),
  redeem: z.boolean().optional(),
});
const posSchema = z.object({
  customerId: z.string().regex(UUID_RE).nullable(),
  paymentMethod: z.enum(['cash', 'transfer', 'card']),
  cashTendered: z.number().min(0).max(1000000).nullable(),
  discount: z.number().min(0).max(100000),
  notes: z.string().max(300),
  items: z.array(lineSchema).min(1).max(60),
});

function posItems(items: z.infer<typeof posSchema>['items']) {
  return items.map((i) => ({ product_id: i.productId, quantity: i.quantity, option_ids: i.optionIds, notes: i.notes ?? '', redeem: !!i.redeem }));
}

export async function quotePosOrder(input: unknown): Promise<{ ok: true; quote: Quote } | { ok: false; error: string }> {
  if (!(await getStaff())) return { ok: false, error: DENIED.message ?? '' };
  const parsed = posSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Revisa la venta.' };
  const d = parsed.data;
  const { data, error } = await createServiceClient().rpc('quote_order', {
    p: { user_id: d.customerId, channel: 'pos', fulfillment: 'pickup', payment_method: d.paymentMethod, discount: d.discount, items: posItems(d.items) },
  });
  if (error) return { ok: false, error: dbMessage(error, 'No pudimos calcular la venta.') };
  return { ok: true, quote: data as Quote };
}

export async function createPosOrder(
  input: unknown,
): Promise<{ ok: true; id: string; code: string; total: number; change: number | null } | { ok: false; error: string }> {
  const staff = await getStaff();
  if (!staff) return { ok: false, error: DENIED.message ?? '' };
  const parsed = posSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Revisa la venta.' };
  const d = parsed.data;

  const service = createServiceClient();
  let name = '';
  let phone = '';
  if (d.customerId) {
    const { data: c } = await service.from('profiles').select('full_name, phone').eq('id', d.customerId).maybeSingle();
    if (!c) return { ok: false, error: 'No encontramos a ese cliente.' };
    name = c.full_name ?? '';
    phone = c.phone ?? '';
  }

  const { data, error } = await service.rpc('create_order', {
    p: {
      user_id: d.customerId,
      channel: 'pos',
      fulfillment: 'pickup',
      payment_method: d.paymentMethod,
      customer_name: name,
      customer_phone: phone,
      discount: d.discount,
      cash_tendered: d.paymentMethod === 'cash' ? d.cashTendered : null,
      notes: d.notes,
      created_by: staff.id,
      items: posItems(d.items),
    },
  });
  if (error) return { ok: false, error: dbMessage(error, 'No pudimos registrar la venta.') };
  const res = data as { id: string; code: string; total: number };
  revalidatePath('/admin', 'layout');
  return {
    ok: true,
    id: res.id,
    code: res.code,
    total: Number(res.total),
    change: d.paymentMethod === 'cash' && d.cashTendered !== null ? Math.max(0, d.cashTendered - Number(res.total)) : null,
  };
}

export async function lookupCustomerByPhone(phone: string): Promise<PosCustomer | null> {
  if (!(await getStaff())) return null;
  const p = normalizePhone(phone);
  if (!isValidPhone(p)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from('profiles').select('id, full_name, points_balance').eq('phone', p).limit(1).maybeSingle();
  return (data as PosCustomer | null) ?? null;
}

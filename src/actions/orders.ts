'use server';

import { after } from 'next/server';
import { notifyStaff } from '@/lib/push';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createServiceClient } from '@/lib/supabase/service';
import { getProfile, getUser } from '@/lib/auth';
import { getSettings, getZones } from '@/lib/data';
import { validateSchedule } from '@/lib/schedule';
import { dbMessage } from '@/lib/errors';
import { EXT, sniffType } from '@/lib/uploads';
import { EMAIL_RE, UUID_RE, isValidPhone, normalizePhone } from '@/lib/utils';
import type { ActionResult, PlaceOrderResult, Quote, QuoteResponse } from '@/lib/types';

const uuid = z.string().regex(UUID_RE);

const lineSchema = z.object({
  productId: uuid,
  quantity: z.number().int().min(1).max(50),
  optionIds: z.array(uuid).max(40),
  notes: z.string().max(200).optional(),
  redeem: z.boolean().optional(),
});

const quoteSchema = z.object({
  fulfillment: z.enum(['pickup', 'delivery']),
  zoneId: uuid.nullable(),
  paymentMethod: z.enum(['transfer', 'cash']),
  ageConfirmed: z.boolean(),
  items: z.array(lineSchema).min(1).max(40),
});

const orderSchema = quoteSchema.extend({
  name: z.string().trim().min(2).max(80),
  phone: z.string().max(30),
  email: z.string().trim().max(120),
  address: z.object({
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
    street: z.string().trim().max(120),
    crossStreets: z.string().trim().max(120),
    houseNumber: z.string().trim().max(30),
    references: z.string().trim().max(200),
  }),
  scheduledFor: z.string().max(40).nullable(),
  cashTendered: z.number().min(0).max(100000).nullable(),
  notes: z.string().trim().max(300),
  consent: z.boolean(),
  website: z.string().max(200),
});

type QuoteInput = z.infer<typeof quoteSchema>;

function rpcItems(items: QuoteInput['items']) {
  return items.map((i) => ({
    product_id: i.productId,
    quantity: i.quantity,
    option_ids: i.optionIds,
    notes: i.notes ?? '',
    redeem: !!i.redeem,
  }));
}

function fieldMessage(path: PropertyKey[]): string {
  const key = String(path[0] ?? '');
  const map: Record<string, string> = {
    name: 'Escribe tu nombre.',
    phone: 'Escribe un teléfono de 10 dígitos.',
    email: 'Revisa tu correo.',
    items: 'Tu carrito está vacío o tiene productos no válidos.',
    zoneId: 'Elige una zona de entrega.',
    cashTendered: 'Revisa con cuánto pagarás.',
  };
  return map[key] ?? 'Revisa los datos de tu pedido.';
}

/** Cotiza el carrito con los precios reales de la base de datos. */
export async function quoteOrder(input: unknown): Promise<QuoteResponse> {
  const parsed = quoteSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Revisa tu carrito.' };
  const d = parsed.data;
  const user = await getUser();
  const service = createServiceClient();
  const { data, error } = await service.rpc('quote_order', {
    p: {
      user_id: user?.id ?? null,
      channel: 'web',
      fulfillment: d.fulfillment,
      zone_id: d.zoneId,
      payment_method: d.paymentMethod,
      age_confirmed: d.ageConfirmed,
      items: rpcItems(d.items),
    },
  });
  if (error) return { ok: false, error: dbMessage(error, 'No pudimos calcular tu pedido.') };
  return { ok: true, quote: data as Quote };
}

/** Crea el pedido. Todas las reglas (precios, horarios, puntos, existencias) se validan en el servidor. */
export async function placeOrder(input: unknown): Promise<PlaceOrderResult> {
  const parsed = orderSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: fieldMessage(parsed.error.issues[0]?.path ?? []) };
  const d = parsed.data;

  if (d.website !== '') return { ok: false, error: 'No pudimos procesar tu pedido.' }; // señuelo anti-bots
  if (!d.consent) return { ok: false, error: 'Acepta el aviso de privacidad para continuar.' };

  const phone = normalizePhone(d.phone);
  if (!isValidPhone(phone)) return { ok: false, error: 'Escribe un teléfono de 10 dígitos.' };
  if (d.email !== '' && !EMAIL_RE.test(d.email)) return { ok: false, error: 'Revisa tu correo.' };

  const [settings, zones, user, profile] = await Promise.all([getSettings(), getZones(), getUser(), getProfile()]);
  if (!user && !settings.ordering.guest_checkout) return { ok: false, error: 'Inicia sesión para hacer tu pedido.' };

  const zone = d.fulfillment === 'delivery' ? (zones.find((z) => z.id === d.zoneId) ?? null) : null;
  if (d.fulfillment === 'delivery') {
    if (!zone) return { ok: false, error: 'Elige una zona de entrega.' };
    if (d.address.street.length < 3) return { ok: false, error: 'Escribe tu dirección de entrega.' };
  }

  const scheduleError = validateSchedule({ settings, fulfillment: d.fulfillment, zone, scheduledFor: d.scheduledFor });
  if (scheduleError) return { ok: false, error: scheduleError };

  const service = createServiceClient();
  await service.rpc('expire_transfer_orders');
  const { data, error } = await service.rpc('create_order', {
    p: {
      user_id: user?.id ?? null,
      channel: 'web',
      fulfillment: d.fulfillment,
      zone_id: d.zoneId,
      payment_method: d.paymentMethod,
      age_confirmed: d.ageConfirmed,
      customer_name: d.name,
      customer_phone: phone,
      customer_email: d.email,
      address:
        d.fulfillment === 'delivery'
          ? {
              street: d.address.street,
              cross_streets: d.address.crossStreets,
              house_number: d.address.houseNumber,
              references: d.address.references,
              lat: d.address.lat,
              lng: d.address.lng,
            }
          : null,
      scheduled_for: d.scheduledFor,
      cash_tendered: d.paymentMethod === 'cash' ? d.cashTendered : null,
      notes: d.notes,
      items: rpcItems(d.items),
    },
  });
  if (error) return { ok: false, error: dbMessage(error, 'No pudimos crear tu pedido. Inténtalo de nuevo.') };

  const created = data as { code: string; token: string };

  // Recordar datos para la próxima compra (mejor esfuerzo)
  if (user) {
    const patch: Record<string, unknown> = {};
    if (d.fulfillment === 'delivery') {
      patch.default_address = {
        zone_id: d.zoneId,
        street: d.address.street,
        cross_streets: d.address.crossStreets,
        house_number: d.address.houseNumber,
        references: d.address.references,
        lat: d.address.lat,
        lng: d.address.lng,
      };
    }
    if (!profile?.full_name) patch.full_name = d.name;
    if (!profile?.phone) patch.phone = phone;
    if (Object.keys(patch).length > 0) await service.from('profiles').update(patch).eq('id', user.id);
    revalidatePath('/cuenta');
  }

  after(() => notifyStaff(`Nuevo pedido ${created.code}`));
  return { ok: true, url: `/pedido/${created.code}?t=${created.token}&nuevo=1` };
}

/** Comprobante de transferencia (JPG, PNG, WEBP o PDF de hasta 5 MB). */
export async function uploadPaymentProof(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const code = String(formData.get('code') ?? '');
  const token = String(formData.get('token') ?? '');
  const file = formData.get('file');
  if (!/^RC-\d{4,}$/.test(code) || !UUID_RE.test(token)) return { ok: false, message: 'Enlace de pedido no válido.' };
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: 'Elige tu comprobante.' };
  if (file.size > 5 * 1024 * 1024) return { ok: false, message: 'El archivo pesa más de 5 MB.' };

  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffType(bytes);
  if (!type) return { ok: false, message: 'Sube una imagen (JPG, PNG, WEBP) o un PDF.' };

  const service = createServiceClient();
  const { data: order } = await service
    .from('orders')
    .select('id, status, payment_method, payment_status, payment_proof_path')
    .eq('code', code)
    .eq('tracking_token', token)
    .maybeSingle();
  if (!order) return { ok: false, message: 'No encontramos el pedido.' };
  if (order.payment_method !== 'transfer' || order.payment_status === 'paid' || ['cancelled', 'completed'].includes(order.status)) {
    return { ok: false, message: 'Este pedido ya no necesita comprobante.' };
  }

  const path = `${order.id}/${crypto.randomUUID()}.${EXT[type]}`;
  const { error: upErr } = await service.storage.from('payment-proofs').upload(path, bytes, { contentType: type, upsert: false });
  if (upErr) {
    console.error('[proof]', upErr.message);
    return { ok: false, message: 'No pudimos subir el archivo. Inténtalo de nuevo.' };
  }

  await service.from('orders').update({ payment_proof_path: path, payment_status: 'proof_uploaded' }).eq('id', order.id);
  await service.from('order_events').insert({ order_id: order.id, status: order.status, note: 'Comprobante de pago recibido' });
  if (order.payment_proof_path) await service.storage.from('payment-proofs').remove([order.payment_proof_path]);

  revalidatePath(`/pedido/${code}`);
  after(() => notifyStaff(`Comprobante por revisar: ${code}`, '/admin/pedidos?vista=pago'));
  return { ok: true, message: 'Recibimos tu comprobante. Te avisaremos en cuanto confirmemos el pago.' };
}

'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { getAdmin } from '@/lib/auth';
import { dbMessage } from '@/lib/errors';
import { EXT, sniffType } from '@/lib/uploads';
import { UUID_RE, round2, slugify } from '@/lib/utils';
import type { ActionResult } from '@/lib/types';

const DENIED: ActionResult = { ok: false, message: 'Solo la administración puede hacer esto.' };
const fail = (message: string): ActionResult => ({ ok: false, message });

const str = (v: FormDataEntryValue | null) => String(v ?? '').trim();
const num = (v: FormDataEntryValue | null, fallback = 0) => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : fallback;
};
const flag = (v: FormDataEntryValue | null) => v === 'on' || v === 'true';
const refresh = () => revalidatePath('/', 'layout');

type Supabase = Awaited<ReturnType<typeof createClient>>;

async function uniqueSlug(supabase: Supabase, table: 'categories' | 'products', base: string): Promise<string> {
  const root = base || 'item';
  for (let i = 0; i < 30; i++) {
    const candidate = i === 0 ? root : `${root}-${i + 1}`;
    const { data } = await supabase.from(table).select('id').eq('slug', candidate).maybeSingle();
    if (!data) return candidate;
  }
  return `${root}-${Date.now().toString(36)}`;
}

// ───────── Categorías ─────────
export async function saveCategory(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  if (!(await getAdmin())) return DENIED;
  const id = str(fd.get('id'));
  const name = str(fd.get('name'));
  if (name.length < 2) return fail('Escribe el nombre de la categoría.');
  const color = /^#[0-9a-fA-F]{6}$/.test(str(fd.get('color'))) ? str(fd.get('color')) : '#FAD0DD';
  const row = {
    name: name.slice(0, 60),
    description: str(fd.get('description')).slice(0, 200) || null,
    emoji: str(fd.get('emoji')).slice(0, 8) || null,
    color,
    sort_order: Math.round(num(fd.get('sort_order'))),
    is_active: flag(fd.get('is_active')),
  };
  const supabase = await createClient();
  if (id) {
    if (!UUID_RE.test(id)) return fail('Categoría no válida.');
    const { error } = await supabase.from('categories').update(row).eq('id', id);
    if (error) return fail(dbMessage(error));
  } else {
    const slug = await uniqueSlug(supabase, 'categories', slugify(name));
    const { error } = await supabase.from('categories').insert({ ...row, slug });
    if (error) return fail(dbMessage(error));
  }
  refresh();
  return { ok: true, message: 'Categoría guardada.' };
}

export async function deleteCategory(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  if (!(await getAdmin())) return DENIED;
  const id = str(fd.get('id'));
  if (!UUID_RE.test(id)) return fail('Categoría no válida.');
  const supabase = await createClient();
  const { error } = await supabase.from('categories').delete().eq('id', id);
  if (error) return fail(dbMessage(error));
  refresh();
  return { ok: true, message: 'Categoría eliminada. Sus productos quedaron sin categoría.' };
}

// ───────── Productos ─────────
export async function saveProduct(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  if (!(await getAdmin())) return DENIED;
  const id = str(fd.get('id'));
  const name = str(fd.get('name'));
  if (name.length < 2) return fail('Escribe el nombre del producto.');
  const price = round2(num(fd.get('price'), -1));
  if (price < 0 || price > 100000) return fail('Escribe un precio válido.');
  const categoryId = str(fd.get('category_id'));

  const row = {
    name: name.slice(0, 80),
    description: str(fd.get('description')).slice(0, 400) || null,
    price,
    category_id: UUID_RE.test(categoryId) ? categoryId : null,
    badge: str(fd.get('badge')).slice(0, 24) || null,
    is_active: flag(fd.get('is_active')),
    is_featured: flag(fd.get('is_featured')),
    contains_alcohol: flag(fd.get('contains_alcohol')),
    track_stock: flag(fd.get('track_stock')),
    stock_quantity: Math.max(0, Math.round(num(fd.get('stock_quantity')))),
    sort_order: Math.round(num(fd.get('sort_order'))),
  };

  const supabase = await createClient();
  let productId = id;
  if (id) {
    if (!UUID_RE.test(id)) return fail('Producto no válido.');
    const { error } = await supabase.from('products').update(row).eq('id', id);
    if (error) return fail(dbMessage(error));
  } else {
    const slug = await uniqueSlug(supabase, 'products', slugify(name));
    const { data, error } = await supabase.from('products').insert({ ...row, slug }).select('id').single();
    if (error || !data) return fail(dbMessage(error));
    productId = data.id as string;
  }

  // Imagen
  const service = createServiceClient();
  const file = fd.get('image');
  const removeImage = flag(fd.get('remove_image'));
  if ((file instanceof File && file.size > 0) || removeImage) {
    const { data: current } = await supabase.from('products').select('image_path').eq('id', productId).maybeSingle();
    let newPath: string | null = null;
    if (file instanceof File && file.size > 0) {
      if (file.size > 3 * 1024 * 1024) return fail('La imagen pesa más de 3 MB.');
      const bytes = new Uint8Array(await file.arrayBuffer());
      const type = sniffType(bytes);
      if (!type || type === 'application/pdf') return fail('Sube una imagen JPG, PNG o WEBP.');
      newPath = `${productId}/${crypto.randomUUID()}.${EXT[type]}`;
      const { error: upErr } = await service.storage.from('product-images').upload(newPath, bytes, { contentType: type, upsert: false });
      if (upErr) return fail('No pudimos subir la imagen. El resto de los cambios sí se guardó.');
    }
    await supabase.from('products').update({ image_path: newPath }).eq('id', productId);
    if (current?.image_path) await service.storage.from('product-images').remove([current.image_path as string]);
  }

  // Opciones personalizables
  const groupIds = fd.getAll('group_ids').map(String).filter((g) => UUID_RE.test(g));
  await supabase.from('product_option_groups').delete().eq('product_id', productId);
  if (groupIds.length > 0) {
    const { error } = await supabase
      .from('product_option_groups')
      .insert(groupIds.map((group_id, i) => ({ product_id: productId, group_id, sort_order: i })));
    if (error) return fail(dbMessage(error));
  }

  // Canje por puntos
  const points = Math.round(num(fd.get('reward_points')));
  if (points > 0) {
    const { error } = await supabase
      .from('rewards')
      .upsert({ product_id: productId, points_cost: Math.min(points, 100000), is_active: flag(fd.get('reward_active')) }, { onConflict: 'product_id' });
    if (error) return fail(dbMessage(error));
  } else {
    await supabase.from('rewards').delete().eq('product_id', productId);
  }

  refresh();
  redirect('/admin/productos?guardado=1');
}

export async function toggleProductFlag(productId: string, field: 'is_active' | 'is_featured', value: boolean): Promise<ActionResult> {
  if (!(await getAdmin())) return DENIED;
  if (!UUID_RE.test(productId) || (field !== 'is_active' && field !== 'is_featured')) return fail('Solicitud no válida.');
  const supabase = await createClient();
  const { error } = await supabase.from('products').update({ [field]: value }).eq('id', productId);
  if (error) return fail(dbMessage(error));
  refresh();
  return { ok: true, message: 'Listo.' };
}

export async function deleteProduct(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  if (!(await getAdmin())) return DENIED;
  const id = str(fd.get('id'));
  if (!UUID_RE.test(id)) return fail('Producto no válido.');
  const supabase = await createClient();
  const { data: current } = await supabase.from('products').select('image_path').eq('id', id).maybeSingle();
  const { error } = await supabase.from('products').delete().eq('id', id);
  if (error) return fail(dbMessage(error));
  if (current?.image_path) await createServiceClient().storage.from('product-images').remove([current.image_path as string]);
  refresh();
  redirect('/admin/productos');
}

// ───────── Grupos de opciones ─────────
const uuid = z.string().regex(UUID_RE);
const groupSchema = z.object({
  id: uuid.nullable(),
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(160),
  min_select: z.number().int().min(0).max(20),
  max_select: z.number().int().min(1).max(20),
  sort_order: z.number().int().min(-1000).max(1000),
  options: z
    .array(
      z.object({
        id: uuid.nullable(),
        name: z.string().trim().min(1).max(60),
        price_delta: z.number().min(-10000).max(10000),
        is_default: z.boolean(),
        is_active: z.boolean(),
      }),
    )
    .min(1)
    .max(40),
});

export async function saveOptionGroup(input: unknown): Promise<ActionResult> {
  if (!(await getAdmin())) return DENIED;
  const parsed = groupSchema.safeParse(input);
  if (!parsed.success) return fail('Revisa el nombre del grupo y que cada opción tenga nombre y precio.');
  const g = parsed.data;
  if (g.max_select < g.min_select) return fail('El máximo no puede ser menor que el mínimo.');
  if (g.min_select > g.options.filter((o) => o.is_active).length) return fail('El mínimo es mayor que el número de opciones activas.');

  const supabase = await createClient();
  const groupRow = { name: g.name, description: g.description || null, min_select: g.min_select, max_select: g.max_select, sort_order: g.sort_order };
  let groupId = g.id;
  if (groupId) {
    const { error } = await supabase.from('option_groups').update(groupRow).eq('id', groupId);
    if (error) return fail(dbMessage(error));
  } else {
    const { data, error } = await supabase.from('option_groups').insert(groupRow).select('id').single();
    if (error || !data) return fail(dbMessage(error));
    groupId = data.id as string;
  }

  const { data: existing } = await supabase.from('options').select('id').eq('group_id', groupId);
  const keep = new Set(g.options.map((o) => o.id).filter((x): x is string => !!x));
  const removed = ((existing ?? []) as { id: string }[]).map((o) => o.id).filter((oid) => !keep.has(oid));
  if (removed.length > 0) await supabase.from('options').delete().in('id', removed);

  const rows = g.options.map((o, i) => ({
    ...(o.id ? { id: o.id } : {}),
    group_id: groupId,
    name: o.name,
    price_delta: round2(o.price_delta),
    is_default: o.is_default,
    is_active: o.is_active,
    sort_order: i,
  }));
  const withId = rows.filter((r) => 'id' in r);
  const withoutId = rows.filter((r) => !('id' in r));
  if (withId.length > 0) {
    const { error } = await supabase.from('options').upsert(withId, { onConflict: 'id' });
    if (error) return fail(dbMessage(error));
  }
  if (withoutId.length > 0) {
    const { error } = await supabase.from('options').insert(withoutId);
    if (error) return fail(dbMessage(error));
  }
  refresh();
  return { ok: true, message: 'Grupo de opciones guardado.' };
}

export async function deleteOptionGroup(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  if (!(await getAdmin())) return DENIED;
  const id = str(fd.get('id'));
  if (!UUID_RE.test(id)) return fail('Grupo no válido.');
  const supabase = await createClient();
  const { error } = await supabase.from('option_groups').delete().eq('id', id);
  if (error) return fail(dbMessage(error));
  refresh();
  return { ok: true, message: 'Grupo eliminado.' };
}

export async function saveZone(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  if (!(await getAdmin())) return DENIED;
  const id = str(fd.get('id'));
  const name = str(fd.get('name'));
  if (name.length < 2) return fail('Escribe el nombre de la zona.');
  const days = fd
    .getAll('days')
    .map((d) => Number(d))
    .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6);
  const row = {
    name: name.slice(0, 60),
    fee: Math.max(0, round2(num(fd.get('fee')))),
    min_order: Math.max(0, round2(num(fd.get('min_order')))),
    eta_minutes: Math.max(5, Math.min(600, Math.round(num(fd.get('eta_minutes'), 45)))),
    days,
    sort_order: Math.round(num(fd.get('sort_order'))),
    is_active: flag(fd.get('is_active')),
  };
  const supabase = await createClient();
  const { error } = id
    ? UUID_RE.test(id)
      ? await supabase.from('delivery_zones').update(row).eq('id', id)
      : { error: { message: 'Zona no válida.', code: 'P0001' } }
    : await supabase.from('delivery_zones').insert(row);
  if (error) return fail(dbMessage(error));
  refresh();
  return { ok: true, message: 'Zona guardada.' };
}

export async function deleteZone(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  if (!(await getAdmin())) return DENIED;
  const id = str(fd.get('id'));
  if (!UUID_RE.test(id)) return fail('Zona no válida.');
  const supabase = await createClient();
  const { error } = await supabase.from('delivery_zones').delete().eq('id', id);
  if (error) return fail(dbMessage(error));
  refresh();
  return { ok: true, message: 'Zona eliminada.' };
}

// ───────── Clientes ─────────
export async function adjustPoints(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  if (!(await getAdmin())) return DENIED;
  const userId = str(fd.get('user_id'));
  const delta = Math.round(num(fd.get('delta')));
  if (!UUID_RE.test(userId)) return fail('Cliente no válido.');
  if (delta === 0) return fail('Escribe cuántos puntos sumar (+) o restar (−).');
  const supabase = await createClient();
  const { error } = await supabase.rpc('adjust_points', { p_user: userId, p_delta: delta, p_note: str(fd.get('note')) });
  if (error) return fail(dbMessage(error));
  revalidatePath('/admin', 'layout');
  return { ok: true, message: 'Puntos ajustados.' };
}

export async function changeRole(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  if (!(await getAdmin())) return DENIED;
  const userId = str(fd.get('user_id'));
  const role = str(fd.get('role'));
  if (!UUID_RE.test(userId) || !['customer', 'staff', 'admin'].includes(role)) return fail('Solicitud no válida.');
  const supabase = await createClient();
  const { error } = await supabase.rpc('set_user_role', { p_user: userId, p_role: role });
  if (error) return fail(dbMessage(error));
  revalidatePath('/admin', 'layout');
  return { ok: true, message: 'Rol actualizado.' };
}

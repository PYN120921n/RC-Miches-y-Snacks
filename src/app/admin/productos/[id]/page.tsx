import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { deleteProduct } from '@/actions/admin-catalog';
import { ProductForm, type ProductFormValues } from '@/components/admin/product-form';
import { ActionForm } from '@/components/ui/action-form';
import { ConfirmSubmitButton } from '@/components/ui/confirm-submit-button';
import { requireAdmin } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import type { Category } from '@/lib/types';
import { isUuid } from '@/lib/utils';

export const metadata: Metadata = { title: 'Editar producto' };

interface Raw {
  id: string;
  name: string;
  description: string | null;
  price: number;
  category_id: string | null;
  badge: string | null;
  image_path: string | null;
  is_active: boolean;
  is_featured: boolean;
  contains_alcohol: boolean;
  track_stock: boolean;
  stock_quantity: number;
  sort_order: number;
  product_option_groups: { group_id: string; sort_order: number }[] | null;
  rewards: { points_cost: number; is_active: boolean } | { points_cost: number; is_active: boolean }[] | null;
}

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  await requireAdmin(`/admin/productos/${id}`);
  const supabase = await createClient();
  const [prod, cats, groups] = await Promise.all([
    supabase.from('products').select('*, product_option_groups(group_id, sort_order), rewards(points_cost, is_active)').eq('id', id).maybeSingle(),
    supabase.from('categories').select('*').order('sort_order').order('name'),
    supabase.from('option_groups').select('id, name, min_select, max_select').order('sort_order').order('name'),
  ]);
  const raw = prod.data as unknown as Raw | null;
  if (!raw) notFound();
  const reward = Array.isArray(raw.rewards) ? raw.rewards[0] : raw.rewards;

  const values: ProductFormValues = {
    id: raw.id,
    name: raw.name,
    description: raw.description,
    price: Number(raw.price),
    category_id: raw.category_id,
    badge: raw.badge,
    image_path: raw.image_path,
    is_active: raw.is_active,
    is_featured: raw.is_featured,
    contains_alcohol: raw.contains_alcohol,
    track_stock: raw.track_stock,
    stock_quantity: raw.stock_quantity,
    sort_order: raw.sort_order,
    group_ids: [...(raw.product_option_groups ?? [])].sort((a, b) => a.sort_order - b.sort_order).map((g) => g.group_id),
    reward_points: reward?.points_cost ?? null,
    reward_active: reward?.is_active ?? true,
  };

  return (
    <div className="grid gap-6">
      <h1 className="text-3xl font-black">Editar: {raw.name}</h1>
      <ProductForm product={values} categories={(cats.data ?? []) as Category[]} groups={(groups.data ?? []) as { id: string; name: string; min_select: number; max_select: number }[]} />
      <section aria-labelledby="peligro" className="rounded-3xl border border-red-200 bg-white p-5 sm:p-6">
        <h2 id="peligro" className="mb-2 text-xl font-extrabold text-red-800">Eliminar producto</h2>
        <p className="mb-3 text-ink-soft">Los pedidos anteriores conservan su historial. Si solo quieres ocultarlo, apaga «Visible en el menú».</p>
        <ActionForm action={deleteProduct}>
          <input type="hidden" name="id" value={raw.id} />
          <ConfirmSubmitButton variant="danger" message="¿Eliminar este producto? Esta acción no se puede deshacer." pendingText="Eliminando…">Eliminar producto</ConfirmSubmitButton>
        </ActionForm>
      </section>
    </div>
  );
}

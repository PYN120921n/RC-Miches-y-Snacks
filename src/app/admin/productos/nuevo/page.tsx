import type { Metadata } from 'next';
import { ProductForm } from '@/components/admin/product-form';
import { requireAdmin } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import type { Category } from '@/lib/types';

export const metadata: Metadata = { title: 'Nuevo producto' };

export default async function NewProductPage() {
  await requireAdmin('/admin/productos/nuevo');
  const supabase = await createClient();
  const [cats, groups] = await Promise.all([
    supabase.from('categories').select('*').order('sort_order').order('name'),
    supabase.from('option_groups').select('id, name, min_select, max_select').order('sort_order').order('name'),
  ]);
  return (
    <div className="grid gap-6">
      <h1 className="text-3xl font-black">Nuevo producto</h1>
      <ProductForm categories={(cats.data ?? []) as Category[]} groups={(groups.data ?? []) as { id: string; name: string; min_select: number; max_select: number }[]} />
    </div>
  );
}

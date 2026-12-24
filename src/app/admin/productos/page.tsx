import type { Metadata } from 'next';
import Link from 'next/link';
import { Plus, Wine } from 'lucide-react';
import { ProductToggles } from '@/components/admin/product-toggles';
import { Badge } from '@/components/ui/badge';
import { buttonClass } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ProductVisual } from '@/components/ui/product-visual';
import { requireAdmin } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { formatMXN } from '@/lib/utils';

export const metadata: Metadata = { title: 'Productos' };

interface Row {
  id: string;
  name: string;
  price: number;
  image_path: string | null;
  is_active: boolean;
  is_featured: boolean;
  track_stock: boolean;
  stock_quantity: number;
  contains_alcohol: boolean;
  categories: { name: string; emoji: string | null; color: string } | { name: string; emoji: string | null; color: string }[] | null;
  rewards: { points_cost: number; is_active: boolean } | { points_cost: number; is_active: boolean }[] | null;
}
const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ guardado?: string }> }) {
  await requireAdmin('/admin/productos');
  const { guardado } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase
    .from('products')
    .select('id, name, price, image_path, is_active, is_featured, track_stock, stock_quantity, contains_alcohol, categories(name, emoji, color), rewards(points_cost, is_active)')
    .order('sort_order')
    .order('name');
  const products = (data ?? []) as unknown as Row[];

  return (
    <div className="grid gap-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black">Productos</h1>
        </div>
        <Link href="/admin/productos/nuevo" className={buttonClass('primary', 'lg')}>
          <Plus className="size-5" aria-hidden />
          Nuevo producto
        </Link>
      </header>
      {guardado && <p role="status" className="rounded-2xl bg-emerald-100 px-5 py-3 font-bold text-emerald-950">Producto guardado.</p>}

      {products.length === 0 ? (
        <EmptyState title="Aún no hay productos">
          <p>Crea tu primer producto para que aparezca en el menú.</p>
        </EmptyState>
      ) : (
        <ul className="grid gap-3">
          {products.map((p) => {
            const c = one(p.categories);
            const r = one(p.rewards);
            return (
              <li key={p.id} className="grid items-center gap-4 rounded-3xl border border-rc-200 bg-white p-4 sm:grid-cols-[auto_1fr_auto_auto]">
                <ProductVisual name={p.name} image={p.image_path} emoji={c?.emoji} color={c?.color} className="size-20 rounded-2xl" sizes="80px" />
                <div className="grid gap-1">
                  <Link href={`/admin/productos/${p.id}`} className="text-lg font-extrabold text-rc-900 hover:underline">{p.name}</Link>
                  <p className="text-ink-soft">{c ? `${c.emoji ?? ''} ${c.name}` : 'Sin categoría'}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {!p.is_active && <Badge tone="gray">Oculto</Badge>}
                    {p.track_stock && <Badge tone={p.stock_quantity > 0 ? 'blue' : 'red'}>{p.stock_quantity > 0 ? `${p.stock_quantity} pzas` : 'Agotado'}</Badge>}
                    {r && <Badge tone="rose">Premio: {r.points_cost} pts{r.is_active ? '' : ' (inactivo)'}</Badge>}
                    {p.contains_alcohol && <Badge tone="amber"><Wine className="size-3" aria-hidden />+18</Badge>}
                  </div>
                </div>
                <p className="text-xl font-black">{formatMXN(p.price)}</p>
                <div className="flex items-center gap-4">
                  <ProductToggles id={p.id} isActive={p.is_active} isFeatured={p.is_featured} />
                  <Link href={`/admin/productos/${p.id}`} className={buttonClass('soft', 'sm')}>Editar</Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

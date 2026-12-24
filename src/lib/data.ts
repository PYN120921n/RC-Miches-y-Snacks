import { unstable_rethrow } from 'next/navigation';
import 'server-only';
import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';
import { mergeSettings, type FullSettings } from '@/lib/settings';
import type { Category, DeliveryZone, MenuGroup, MenuProduct } from '@/lib/types';

/** Configuración del negocio (los valores de la base de datos se mezclan sobre los predeterminados). */
export const getSettings = cache(async (): Promise<FullSettings> => {
  try {
    const supabase = await createClient();
    const { data } = await supabase.from('settings').select('key, value');
    return mergeSettings((data ?? []) as { key: string; value: unknown }[]);
  } catch (e) {
    unstable_rethrow(e);
    console.error('[settings]', e);
    return mergeSettings([]);
  }
});

export const getCategories = cache(async (): Promise<Category[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase.from('categories').select('*').eq('is_active', true).order('sort_order').order('name');
  if (error) console.error('[categories]', error.message);
  return (data ?? []) as Category[];
});

export const getZones = cache(async (): Promise<DeliveryZone[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase.from('delivery_zones').select('*').eq('is_active', true).order('sort_order').order('name');
  if (error) console.error('[zones]', error.message);
  return ((data ?? []) as (Omit<DeliveryZone, 'days'> & { days: number[] | null })[]).map((z) => ({ ...z, days: z.days ?? [] }));
});

// ───────── Menú ─────────
export const PRODUCT_SELECT = `
  id, slug, name, description, price, image_path, badge, is_featured, contains_alcohol,
  track_stock, stock_quantity, category_id,
  rewards ( points_cost, is_active ),
  product_option_groups (
    sort_order,
    option_groups (
      id, name, description, min_select, max_select, sort_order,
      options ( id, name, price_delta, is_default, is_active, sort_order )
    )
  )
`;

interface RawOption {
  id: string;
  name: string;
  price_delta: number;
  is_default: boolean;
  is_active: boolean;
  sort_order: number;
}
interface RawGroup {
  id: string;
  name: string;
  description: string | null;
  min_select: number;
  max_select: number;
  sort_order: number;
  options: RawOption[] | null;
}
export interface RawProduct {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  price: number;
  image_path: string | null;
  badge: string | null;
  is_featured: boolean;
  contains_alcohol: boolean;
  track_stock: boolean;
  stock_quantity: number;
  category_id: string | null;
  rewards: { points_cost: number; is_active: boolean } | { points_cost: number; is_active: boolean }[] | null;
  product_option_groups: { sort_order: number; option_groups: RawGroup | null }[] | null;
}

export function toMenuProduct(row: RawProduct): MenuProduct {
  const reward = Array.isArray(row.rewards) ? row.rewards[0] : row.rewards;
  const groups: MenuGroup[] = (row.product_option_groups ?? [])
    .filter((l): l is { sort_order: number; option_groups: RawGroup } => !!l.option_groups)
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((l) => ({
      id: l.option_groups.id,
      name: l.option_groups.name,
      description: l.option_groups.description,
      min_select: l.option_groups.min_select,
      max_select: l.option_groups.max_select,
      options: (l.option_groups.options ?? [])
        .filter((o) => o.is_active)
        .sort((a, b) => a.sort_order - b.sort_order)
        .map((o) => ({ id: o.id, name: o.name, price_delta: Number(o.price_delta), is_default: o.is_default })),
    }));
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    price: Number(row.price),
    image_path: row.image_path,
    badge: row.badge,
    is_featured: row.is_featured,
    contains_alcohol: row.contains_alcohol,
    available: !row.track_stock || row.stock_quantity > 0,
    category_id: row.category_id,
    groups,
    reward_points: reward && reward.is_active ? reward.points_cost : null,
  };
}

export const getMenu = cache(async (): Promise<{ categories: Category[]; products: MenuProduct[] }> => {
  const supabase = await createClient();
  const [categories, productsRes] = await Promise.all([
    getCategories(),
    supabase.from('products').select(PRODUCT_SELECT).eq('is_active', true).order('sort_order').order('name'),
  ]);
  if (productsRes.error) console.error('[products]', productsRes.error.message);
  const products = ((productsRes.data ?? []) as unknown as RawProduct[]).map(toMenuProduct);
  return { categories, products };
});

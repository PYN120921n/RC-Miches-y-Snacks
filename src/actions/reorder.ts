'use server';

import type { CartItem } from '@/lib/cart';
import { createClient } from '@/lib/supabase/server';

type Opt = { id: string; name: string; price_delta: number; is_active?: boolean };
type Prod = { id: string; name: string; price: number; contains_alcohol: boolean; product_option_groups: { option_groups: { name: string; options: Opt[] } }[] };
type Line = { product_id: string | null; quantity: number; options: { group: string; name: string }[]; notes: string | null; is_reward: boolean };

/** Productos de un pedido propio, a precios de hoy. Los canjes no se repiten. */
export async function reorderItems(code: string): Promise<{ items: Omit<CartItem, 'key'>[]; skipped: number }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { items: [], skipped: 0 };
  const { data } = await supabase.from('orders').select('order_items(product_id, quantity, options, notes, is_reward)').eq('code', code).eq('user_id', user.id).maybeSingle();
  const lines = ((data?.order_items ?? []) as Line[]).filter((l) => !l.is_reward);
  const found = await supabase.from('products').select('id, name, price, contains_alcohol, product_option_groups(option_groups(name, options(*)))').in('id', lines.flatMap((l) => l.product_id ?? [])).eq('is_active', true);
  const products = new Map(((found.data ?? []) as unknown as Prod[]).map((p) => [p.id, p]));

  const items = lines.flatMap((l) => {
    const p = products.get(l.product_id ?? '');
    if (!p) return [];
    const opts = l.options.flatMap((o) => p.product_option_groups.find((g) => g.option_groups.name === o.group)?.option_groups.options.filter((x) => x.name === o.name && x.is_active !== false) ?? []);
    return [{ productId: p.id, name: p.name, unitPrice: Number(p.price) + opts.reduce((n, o) => n + Number(o.price_delta), 0), quantity: l.quantity, optionIds: opts.map((o) => o.id), optionLabels: opts.map((o) => o.name), notes: l.notes ?? '', containsAlcohol: p.contains_alcohol }];
  });
  return { items, skipped: lines.length - items.length };
}

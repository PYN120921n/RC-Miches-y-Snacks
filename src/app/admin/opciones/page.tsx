import type { Metadata } from 'next';
import { deleteOptionGroup } from '@/actions/admin-catalog';
import { EMPTY_GROUP, OptionGroupEditor, type GroupDraft } from '@/components/admin/option-group-editor';
import { ActionForm } from '@/components/ui/action-form';
import { ConfirmSubmitButton } from '@/components/ui/confirm-submit-button';
import { requireAdmin } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Opciones' };

interface Raw {
  id: string;
  name: string;
  description: string | null;
  min_select: number;
  max_select: number;
  sort_order: number;
  options: { id: string; name: string; price_delta: number; is_default: boolean; is_active: boolean; sort_order: number }[] | null;
  product_option_groups: { product_id: string }[] | null;
}

export default async function OptionsPage() {
  await requireAdmin('/admin/opciones');
  const supabase = await createClient();
  const { data } = await supabase
    .from('option_groups')
    .select('id, name, description, min_select, max_select, sort_order, options(id, name, price_delta, is_default, is_active, sort_order), product_option_groups(product_id)')
    .order('sort_order')
    .order('name');
  const groups = (data ?? []) as unknown as Raw[];

  const draft = (g: Raw): GroupDraft => ({
    id: g.id,
    name: g.name,
    description: g.description ?? '',
    min_select: g.min_select,
    max_select: g.max_select,
    sort_order: g.sort_order,
    options: [...(g.options ?? [])]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((o) => ({ id: o.id, name: o.name, price_delta: String(o.price_delta), is_default: o.is_default, is_active: o.is_active })),
  });

  return (
    <div className="grid gap-6">
      <header>
        <h1 className="text-3xl font-black">Opciones para personalizar</h1>
      </header>

      <section aria-labelledby="nuevo" className="rounded-3xl border-2 border-dashed border-rc-300 bg-white p-5">
        <h2 id="nuevo" className="mb-4 text-xl font-extrabold">Nuevo grupo</h2>
        <OptionGroupEditor initial={EMPTY_GROUP} resetAfterSave />
      </section>

      <ul className="grid gap-3">
        {groups.map((g) => (
          <li key={g.id}>
            <details className="rounded-3xl border border-rc-200 bg-white p-5">
              <summary className="flex min-h-11 cursor-pointer flex-wrap items-center justify-between gap-2 text-lg font-extrabold">
                <span>{g.name}</span>
                <span className="text-sm font-bold text-ink-soft">{(g.options ?? []).length} opciones, en {(g.product_option_groups ?? []).length} productos</span>
              </summary>
              <div className="mt-4 grid gap-4">
                <OptionGroupEditor initial={draft(g)} />
                <ActionForm action={deleteOptionGroup} className="border-t border-rc-100 pt-4">
                  <input type="hidden" name="id" value={g.id} />
                  <ConfirmSubmitButton variant="danger" size="sm" message="¿Eliminar este grupo? Se quitará de todos los productos que lo usan." pendingText="Eliminando…">Eliminar grupo</ConfirmSubmitButton>
                </ActionForm>
              </div>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}

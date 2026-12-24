import type { Metadata } from 'next';
import { deleteCategory, saveCategory } from '@/actions/admin-catalog';
import { ActionForm } from '@/components/ui/action-form';
import { ConfirmSubmitButton } from '@/components/ui/confirm-submit-button';
import { TextField, Toggle } from '@/components/ui/form';
import { SubmitButton } from '@/components/ui/submit-button';
import { requireAdmin } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import type { Category } from '@/lib/types';

export const metadata: Metadata = { title: 'Categorías' };

function CategoryFields({ c }: { c?: Category }) {
  return (
    <div className="grid gap-4 md:grid-cols-[5rem_1fr_1fr_6rem_6rem]">
      <TextField label="Emoji" name="emoji" defaultValue={c?.emoji ?? ''} maxLength={8} placeholder="🍹" />
      <TextField label="Nombre" name="name" defaultValue={c?.name} required maxLength={60} />
      <TextField label="Descripción" name="description" defaultValue={c?.description ?? ''} maxLength={200} />
      <label className="grid gap-1.5 text-sm font-bold" htmlFor={`color-${c?.id ?? 'nueva'}`}>
        Color
        <input id={`color-${c?.id ?? 'nueva'}`} type="color" name="color" defaultValue={c?.color ?? '#FAD0DD'} className="h-11 w-full cursor-pointer rounded-xl border border-rc-200 bg-white p-1" />
      </label>
      <TextField label="Orden" name="sort_order" type="number" step="1" defaultValue={c?.sort_order ?? 0} />
    </div>
  );
}

export default async function CategoriesPage() {
  await requireAdmin('/admin/categorias');
  const supabase = await createClient();
  const { data } = await supabase.from('categories').select('*').order('sort_order').order('name');
  const categories = (data ?? []) as Category[];

  return (
    <div className="grid gap-6">
      <header>
        <h1 className="text-3xl font-black">Categorías</h1>
      </header>

      <section aria-labelledby="nueva" className="rounded-3xl border-2 border-dashed border-rc-300 bg-white p-5">
        <h2 id="nueva" className="mb-4 text-xl font-extrabold">Nueva categoría</h2>
        <ActionForm action={saveCategory} className="grid gap-4" resetOnSuccess>
          <CategoryFields />
          <Toggle name="is_active" defaultChecked label="Visible en el menú" />
          <SubmitButton pendingText="Guardando…" className="w-fit">Crear categoría</SubmitButton>
        </ActionForm>
      </section>

      <ul className="grid gap-3">
        {categories.map((c) => (
          <li key={c.id} className="rounded-3xl border border-rc-200 bg-white p-5">
            <details>
            <summary className="min-h-11 cursor-pointer py-2 text-lg font-extrabold">{c.emoji} {c.name}</summary>
            <ActionForm action={saveCategory} className="grid gap-4">
              <input type="hidden" name="id" value={c.id} />
              <CategoryFields c={c} />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Toggle name="is_active" defaultChecked={c.is_active} label="Visible en el menú" />
                <SubmitButton size="sm" pendingText="Guardando…">Guardar</SubmitButton>
              </div>
            </ActionForm>
            <ActionForm action={deleteCategory} className="mt-3 border-t border-rc-100 pt-3">
              <input type="hidden" name="id" value={c.id} />
              <ConfirmSubmitButton variant="ghost" size="sm" className="text-red-800 hover:bg-red-50" message="¿Eliminar esta categoría? Sus productos quedarán sin categoría." pendingText="Eliminando…">Eliminar categoría</ConfirmSubmitButton>
            </ActionForm>
          </details>
          </li>
        ))}
      </ul>
    </div>
  );
}

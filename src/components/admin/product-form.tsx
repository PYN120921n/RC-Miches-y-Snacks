import Link from 'next/link';
import { saveProduct } from '@/actions/admin-catalog';
import { ActionForm } from '@/components/ui/action-form';
import { CheckField, SelectField, TextAreaField, TextField, Toggle } from '@/components/ui/form';
import { ProductVisual } from '@/components/ui/product-visual';
import { SubmitButton } from '@/components/ui/submit-button';
import { buttonClass } from '@/components/ui/button';
import type { Category } from '@/lib/types';

export interface ProductFormValues {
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
  group_ids: string[];
  reward_points: number | null;
  reward_active: boolean;
}

export function ProductForm({
  product,
  categories,
  groups,
}: {
  product?: ProductFormValues;
  categories: Category[];
  groups: { id: string; name: string; min_select: number; max_select: number }[];
}) {
  const p = product;
  const selectedOrder = new Map((p?.group_ids ?? []).map((id, i) => [id, i]));
  const sortedGroups = [...groups].sort((a, b) => (selectedOrder.get(a.id) ?? 999) - (selectedOrder.get(b.id) ?? 999) || a.name.localeCompare(b.name));
  const cat = categories.find((c) => c.id === p?.category_id);

  return (
    <ActionForm action={saveProduct} className="grid gap-8">
      {p && <input type="hidden" name="id" value={p.id} />}

      <section aria-labelledby="basico" className="grid gap-4 rounded-3xl border border-rc-200 bg-white p-5 sm:p-6">
        <h2 id="basico" className="text-xl font-extrabold">Información</h2>
        <TextField label="Nombre" name="name" defaultValue={p?.name} required maxLength={80} />
        <TextAreaField label="Descripción" name="description" defaultValue={p?.description ?? ''} maxLength={400} rows={3} hint="Se muestra en el menú. Cuenta qué lleva y cómo se prepara." />
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField label="Precio base (MXN)" name="price" type="number" step="0.01" min="0" defaultValue={p?.price ?? ''} required inputMode="decimal" />
          <SelectField label="Categoría" name="category_id" defaultValue={p?.category_id ?? ''}>
            <option value="">Sin categoría</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>
            ))}
          </SelectField>
          <TextField label="Etiqueta (opcional)" name="badge" defaultValue={p?.badge ?? ''} maxLength={24} placeholder="Ej. Nuevo, Favorita" />
        </div>
      </section>

      <section aria-labelledby="imagen" className="grid gap-4 rounded-3xl border border-rc-200 bg-white p-5 sm:p-6">
        <h2 id="imagen" className="text-xl font-extrabold">Imagen</h2>
        <div className="flex flex-wrap items-center gap-5">
          <ProductVisual name={p?.name ?? 'Producto nuevo'} image={p?.image_path ?? null} emoji={cat?.emoji} color={cat?.color} className="size-32 rounded-2xl" sizes="128px" />
          <div className="grid gap-3">
            <label className="grid gap-1.5">
              <span className="text-sm font-bold text-rc-900">Subir foto (JPG, PNG o WEBP, hasta 3 MB)</span>
              <input type="file" name="image" accept="image/jpeg,image/png,image/webp" className="block w-full cursor-pointer rounded-xl border border-rc-200 bg-white p-2 text-sm file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-rc-100 file:px-4 file:py-2 file:font-bold file:text-rc-800" />
            </label>
            {p?.image_path && <CheckField name="remove_image" label="Quitar la imagen actual" />}
          </div>
        </div>
      </section>

      <section aria-labelledby="opciones" className="grid gap-4 rounded-3xl border border-rc-200 bg-white p-5 sm:p-6">
        <div>
          <h2 id="opciones" className="text-xl font-extrabold">Opciones para personalizar</h2>
          <p className="text-ink-soft">Marca los grupos que aplican (tamaño, escarchado, extras…). Se crean y editan en <Link href="/admin/opciones" className="font-bold text-rc-700 underline">Opciones</Link>.</p>
        </div>
        {sortedGroups.length === 0 ? (
          <p className="rounded-2xl bg-rc-50 p-4 text-ink-soft">Todavía no hay grupos de opciones.</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {sortedGroups.map((g) => (
              <CheckField
                key={g.id}
                name="group_ids"
                value={g.id}
                defaultChecked={p?.group_ids.includes(g.id)}
                className="rounded-2xl border border-rc-200 p-3"
                label={<><strong>{g.name}</strong> <span className="text-ink-soft">({g.min_select === 0 ? 'opcional' : `elige ${g.min_select}`}, máx. {g.max_select})</span></>}
              />
            ))}
          </div>
        )}
      </section>

      <details open={!!p?.track_stock}>
        <summary className="min-h-11 cursor-pointer py-2 text-lg font-extrabold">Más opciones: visibilidad, existencias, canje y orden</summary>
        <div className="mt-3 grid gap-4">
        <TextField label="Orden en el menú" name="sort_order" type="number" step="1" defaultValue={p?.sort_order ?? 0} hint="Los números menores aparecen primero." wrapperClassName="max-w-xs" />
      <section aria-labelledby="reglas" className="grid gap-5 rounded-3xl border border-rc-200 bg-white p-5 sm:p-6">
        <h2 id="reglas" className="text-xl font-extrabold">Disponibilidad y reglas</h2>
        <Toggle name="is_active" defaultChecked={p?.is_active ?? true} label="Visible en el menú" description="Si lo apagas, los clientes ya no lo ven ni lo pueden pedir." />
        <Toggle name="is_featured" defaultChecked={p?.is_featured ?? false} label="Favorito de la casa" description="Aparece en la portada." />
        <Toggle name="contains_alcohol" defaultChecked={p?.contains_alcohol ?? false} label="Contiene alcohol (solo mayores de 18)" description="Pide al cliente confirmar su mayoría de edad al finalizar el pedido." />
        <div className="grid gap-3 sm:grid-cols-[1fr_12rem] sm:items-end">
          <Toggle name="track_stock" defaultChecked={p?.track_stock ?? false} label="Controlar existencias" description="Descuenta piezas con cada pedido y marca Agotado al llegar a 0." />
          <TextField label="Piezas disponibles" name="stock_quantity" type="number" min="0" step="1" defaultValue={p?.stock_quantity ?? 0} />
        </div>
      </section>

      <section aria-labelledby="canje" className="grid gap-4 rounded-3xl border border-rc-200 bg-white p-5 sm:p-6">
        <div>
          <h2 id="canje" className="text-xl font-extrabold">Canje con puntos</h2>
          <p className="text-ink-soft">Si escribes un costo en puntos, los clientes podrán canjear este producto. Déjalo vacío para no ofrecerlo como premio.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-[12rem_1fr] sm:items-end">
          <TextField label="Costo en puntos" name="reward_points" type="number" min="0" step="1" defaultValue={p?.reward_points ?? ''} />
          <Toggle name="reward_active" defaultChecked={p?.reward_active ?? true} label="Premio activo" />
        </div>
      </section>

        </div>
      </details>

      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton size="lg" pendingText="Guardando…">{p ? 'Guardar cambios' : 'Crear producto'}</SubmitButton>
        <Link href="/admin/productos" className={buttonClass('secondary', 'lg')}>Cancelar</Link>
      </div>
    </ActionForm>
  );
}

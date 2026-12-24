'use client';

import { useState, useTransition } from 'react';
import { toggleProductFlag } from '@/actions/admin-catalog';
import { Toggle } from '@/components/ui/form';
import { useToast } from '@/components/ui/toast';

export function ProductToggles({ id, isActive, isFeatured }: { id: string; isActive: boolean; isFeatured: boolean }) {
  const { toast } = useToast();
  const [state, setState] = useState({ is_active: isActive, is_featured: isFeatured });
  const [pending, startTransition] = useTransition();

  function change(field: 'is_active' | 'is_featured', value: boolean) {
    setState((s) => ({ ...s, [field]: value }));
    startTransition(async () => {
      const res = await toggleProductFlag(id, field, value);
      if (!res.ok) {
        setState((s) => ({ ...s, [field]: !value }));
        toast(res.message ?? 'No se pudo cambiar.', 'error');
      }
    });
  }

  return (
    <div className="grid gap-2">
      <Toggle checked={state.is_active} disabled={pending} onChange={(e) => change('is_active', e.target.checked)} label="Visible" />
      <Toggle checked={state.is_featured} disabled={pending} onChange={(e) => change('is_featured', e.target.checked)} label="Favorito" />
    </div>
  );
}

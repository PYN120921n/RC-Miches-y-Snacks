'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { reorderItems } from '@/actions/reorder';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { cartActions } from '@/lib/cart';

export function ReorderButton({ code }: { code: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const { toast } = useToast();
  return (
    <Button size="sm" variant="soft" loading={pending} onClick={() => start(async () => {
      const { items, skipped } = await reorderItems(code);
      if (!items.length) { toast('Esos productos ya no están disponibles.', 'error'); return; }
      items.forEach((i) => cartActions.add(i));
      if (skipped) toast('Algunos productos ya no están disponibles.', 'error');
      router.push('/checkout');
    })}>
      Pedir lo mismo
    </Button>
  );
}

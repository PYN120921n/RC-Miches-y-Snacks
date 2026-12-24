'use client';

import { useEffect } from 'react';
import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function PrintButton({ auto }: { auto?: boolean }) {
  useEffect(() => {
    if (auto) window.print();
  }, [auto]);
  return (
    <div className="no-print mb-4 flex justify-center">
      <Button onClick={() => window.print()}>
        <Printer className="size-4" aria-hidden />
        Imprimir
      </Button>
    </div>
  );
}

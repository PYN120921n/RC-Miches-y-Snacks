'use client';

import { useState } from 'react';
import { formatMXN } from '@/lib/utils';

export function CashCounter({ expected }: { expected: number }) {
  const [counted, setCounted] = useState('');
  const n = counted === '' ? NaN : Number(counted);
  const diff = Number.isNaN(n) ? null : Math.round((n - expected) * 100) / 100;
  return (
    <div className="grid gap-3 rounded-3xl border border-rc-200 bg-white p-5">
      <label className="grid gap-1.5 font-bold">
        Efectivo contado en caja
        <input type="number" inputMode="decimal" min={0} step="0.01" value={counted} onChange={(e) => setCounted(e.target.value)} className="min-h-12 rounded-xl border border-rc-200 bg-white px-4 text-lg" />
      </label>
      {diff !== null && (
        <p role="status" className={`text-xl font-extrabold ${diff === 0 ? 'text-emerald-800' : 'text-red-800'}`}>
          {diff === 0 ? 'Caja cuadrada' : diff > 0 ? `Sobran ${formatMXN(diff)}` : `Faltan ${formatMXN(-diff)}`}
        </p>
      )}
    </div>
  );
}

import { formatMXN } from '@/lib/utils';

export function QuickCash({ total, onPick }: { total: number; onPick: (v: string) => void }) {
  const bills = [50, 100, 200, 500, 1000].filter((b) => b > total).slice(0, 3);
  return (
    <div className="flex flex-wrap gap-2">
      {[total, ...bills].map((v, i) => (
        <button key={v} type="button" onClick={() => onPick(String(v))} className="min-h-11 rounded-full border border-rc-200 bg-white px-4 font-bold text-rc-800 hover:bg-rc-100">
          {i === 0 ? 'Exacto' : formatMXN(v)}
        </button>
      ))}
    </div>
  );
}

import type { ReactNode } from 'react';

export function EmptyState({ emoji = '🍹', title, children }: { emoji?: string; title: string; children?: ReactNode }) {
  return (
    <div className="grid justify-items-center gap-2 rounded-3xl border border-dashed border-rc-300 bg-white px-6 py-12 text-center">
      <span aria-hidden className="text-5xl">
        {emoji}
      </span>
      <p className="text-lg font-extrabold text-rc-900">{title}</p>
      {children && <div className="max-w-md text-ink-soft">{children}</div>}
    </div>
  );
}

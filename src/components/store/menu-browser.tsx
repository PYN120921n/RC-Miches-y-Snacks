'use client';

import { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { controlClass } from '@/components/ui/form';
import type { Category, MenuProduct } from '@/lib/types';
import { cn, normalizeText } from '@/lib/utils';
import { ProductGrid } from './product-grid';

interface Props {
  categories: Category[];
  products: MenuProduct[];
  canRedeem?: boolean;
  pointsBalance?: number;
}

export function MenuBrowser({ categories, products, canRedeem, pointsBalance }: Props) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState<string>(categories[0]?.id ?? '');

  const sections = useMemo(() => {
    const q = normalizeText(query.trim());
    const matches = (p: MenuProduct) => !q || normalizeText(`${p.name} ${p.description ?? ''}`).includes(q);
    const list = categories
      .map((c) => ({ category: c, items: products.filter((p) => p.category_id === c.id && matches(p)) }))
      .filter((s) => s.items.length > 0);
    const orphans = products.filter((p) => !p.category_id && matches(p));
    if (orphans.length > 0) list.push({ category: { id: 'otros', slug: 'otros', name: 'Otros antojos', description: null, emoji: '✨', color: '#FAD0DD', sort_order: 999, is_active: true }, items: orphans });
    return list;
  }, [categories, products, query]);

  const sectionKey = sections.map((s) => s.category.id).join('|');
  useEffect(() => {
    const els = sectionKey
      .split('|')
      .filter(Boolean)
      .map((id) => document.getElementById(`cat-${id}`))
      .filter((el): el is HTMLElement => !!el);
    if (els.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (top) setActive(top.target.id.replace('cat-', ''));
      },
      { rootMargin: '-130px 0px -60% 0px' },
    );
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [sectionKey]);

  return (
    <div className="grid gap-6">
      <div className="sticky top-16 z-20 -mx-4 grid gap-3 border-b border-rc-200 bg-rc-50 px-4 pb-3 pt-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-ink-soft" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar en el menú"
            aria-label="Buscar en el menú"
            className={cn(controlClass, 'pl-11')}
          />
        </div>
        {sections.length > 1 && (
          <nav aria-label="Categorías" className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4">
            {sections.map(({ category }) => (
              <a
                key={category.id}
                href={`#cat-${category.id}`}
                aria-current={active === category.id ? 'true' : undefined}
                className={cn(
                  'inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-extrabold',
                  active === category.id ? 'border-rc-600 bg-rc-600 text-white' : 'border-rc-200 bg-white text-rc-800 hover:bg-rc-100',
                )}
              >
                <span aria-hidden>{category.emoji}</span>
                {category.name}
              </a>
            ))}
          </nav>
        )}
      </div>

      {sections.length === 0 ? (
        <EmptyState title={query ? 'No encontramos ese antojo' : 'Pronto tendremos el menú aquí'}>
          {query ? <p>Prueba con otra palabra, por ejemplo “michelada” o “chamoy”.</p> : <p>Estamos preparando los productos. Vuelve en un momento.</p>}
        </EmptyState>
      ) : (
        sections.map(({ category, items }) => (
          <section key={category.id} id={`cat-${category.id}`} aria-labelledby={`h-${category.id}`} className="scroll-mt-44">
            <div className="mb-4 flex items-center gap-3">
              <span aria-hidden className="grid size-12 place-items-center rounded-2xl text-2xl" style={{ backgroundColor: category.color }}>
                {category.emoji}
              </span>
              <div>
                <h2 id={`h-${category.id}`} className="text-2xl font-extrabold">
                  {category.name}
                </h2>
                {category.description && <p className="text-ink-soft">{category.description}</p>}
              </div>
            </div>
            <ProductGrid products={items} categories={categories} canRedeem={canRedeem} pointsBalance={pointsBalance} />
          </section>
        ))
      )}
    </div>
  );
}

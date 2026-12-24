'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BarChart3Icon } from './icons';
import { ClipboardList, Gift, LayoutDashboard, ListChecks, Menu, Package, Settings, ShoppingCart, Store, Tag, Truck, Users, ExternalLink, Bike, Wallet, ChevronDown } from 'lucide-react';
import { Modal } from '@/components/ui/modal';
import { cn } from '@/lib/utils';

const ICONS = {
  dashboard: LayoutDashboard,
  orders: ClipboardList,
  pos: ShoppingCart,
  products: Package,
  categories: Tag,
  options: ListChecks,
  rewards: Gift,
  zones: Truck,
  customers: Users,
  reports: BarChart3Icon,
  settings: Settings,
  delivery: Bike,
  cash: Wallet,
} as const;

export interface NavItem {
  href: string;
  label: string;
  icon: keyof typeof ICONS;
  group?: string;
}

function NavList({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <nav aria-label="Panel de administración" className="grid gap-1">
      {[undefined, 'Menú y premios', 'Negocio'].map((group) => {
        const links = items.filter((i) => i.group === group);
        if (!links.length) return null;
        const list = links.map(({ href, label, icon }) => {
        const Icon = ICONS[icon];
        const active = href === '/admin' ? path === '/admin' : path === href || path.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? 'page' : undefined}
            className={cn('flex min-h-11 items-center gap-3 rounded-xl px-3 font-bold', active ? 'bg-rc-600 text-white' : 'text-rc-100 hover:bg-white/10')}
          >
            <Icon className="size-5 shrink-0" aria-hidden />
            {label}
          </Link>
        );
        });
        if (!group) return <div key="diario" className="grid gap-1">{list}</div>;
        return (
          <details key={group} open={links.some((i) => path.startsWith(i.href)) || undefined} className="group">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between rounded-xl px-3 font-bold text-rc-200 hover:bg-white/10">
              {group}
              <ChevronDown className="size-4 group-open:rotate-180" aria-hidden />
            </summary>
            <div className="grid gap-1">{list}</div>
          </details>
        );
      })}
      <Link href="/" onClick={onNavigate} className="mt-4 flex min-h-11 items-center gap-3 rounded-xl px-3 font-bold text-rc-200 hover:bg-white/10">
        <Store className="size-5 shrink-0" aria-hidden />
        Ver la tienda
        <ExternalLink className="ml-auto size-4" aria-hidden />
      </Link>
      <Link href="/cuenta" onClick={onNavigate} className="flex min-h-11 items-center px-3 font-bold text-rc-200">Mi cuenta</Link>
    </nav>
  );
}

export function AdminNav({ items, name, role }: { items: NavItem[]; name: string; role: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <aside className="no-print sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-6 overflow-y-auto [&>*]:shrink-0 bg-rc-900 p-4 lg:flex">
        <div className="px-3 pt-2">
          <img src="/brand/logo.webp" alt="RC Micheladas" className="mb-2 size-20 rounded-full" />
          <p className="text-sm text-rc-200">{name} · {role}</p>
        </div>
        <NavList items={items} />
        <p className="mt-auto px-3 text-xs text-rc-300">Desarrollado por CR-Systems</p>
      </aside>

      <div className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-rc-200 bg-white px-4 py-2 lg:hidden">
        <img src="/brand/logo.webp" alt="RC Micheladas" className="size-11 rounded-full" />
        <button type="button" onClick={() => setOpen(true)} aria-label="Abrir menú del panel" className="grid size-11 place-items-center rounded-full text-rc-800 hover:bg-rc-100">
          <Menu className="size-6" aria-hidden />
        </button>
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="Panel" variant="drawer">
        <NavList items={items} onNavigate={() => setOpen(false)} />
      </Modal>
    </>
  );
}

'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function NavLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  const path = usePathname();
  const active = href === '/' ? path === '/' : path === href || path.startsWith(`${href}/`);
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={cn('rounded-full px-4 py-2 text-base font-bold text-rc-800 hover:bg-rc-100', active && 'bg-rc-100 text-rc-900', className)}
    >
      {children}
    </Link>
  );
}

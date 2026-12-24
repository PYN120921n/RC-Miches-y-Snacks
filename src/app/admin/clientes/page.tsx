import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonClass } from '@/components/ui/button';
import { Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { controlClass } from '@/components/ui/form';
import { requireStaff } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import type { Role } from '@/lib/types';
import { cn, formatDate, formatPhone } from '@/lib/utils';
import { waLink } from '@/lib/whatsapp';

export const metadata: Metadata = { title: 'Clientes' };

interface Row {
  id: string;
  full_name: string;
  phone: string | null;
  role: Role;
  points_balance: number;
  created_at: string;
}

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string; promo?: string; msg?: string }> }) {
  const staff = await requireStaff('/admin/clientes');
  const { q = '', promo: mode = '', msg = '' } = await searchParams;
  const promo = mode === '1' && staff.role === 'admin';
  const supabase = await createClient();
  let query = supabase.from('profiles').select('id, full_name, phone, role, points_balance, created_at').order('created_at', { ascending: false }).limit(promo ? 500 : 100);
  if (promo) query = query.eq('marketing_opt_in', true).not('phone', 'is', null);
  const term = q.replace(/[%,()*\\]/g, '').trim().slice(0, 40);
  if (term) query = query.or(`full_name.ilike.%${term}%,phone.ilike.%${term}%`);
  const { data } = await query;
  const rows = (data ?? []) as Row[];

  if (promo) {
    const text = `${msg}\n\nPuedes dejar de recibir promociones en Mi cuenta.`;
    return (
      <div className="mx-auto grid w-full max-w-lg gap-4">
        <header className="flex items-center justify-between gap-3">
          <h1 className="text-3xl font-black">Promociones</h1>
          <Link href="/admin/clientes" className="min-h-11 py-2 font-bold text-rc-700 underline">Ver clientes</Link>
        </header>
        <form action="/admin/clientes" className="grid gap-2">
          <input type="hidden" name="promo" value="1" />
          <textarea name="msg" defaultValue={msg} required rows={3} maxLength={500} aria-label="Mensaje" placeholder="Escribe tu promoción" className={controlClass} />
          <button className={buttonClass('primary', 'lg')}>Preparar envío</button>
        </form>
        <p className="font-bold">{rows.length} aceptan promociones</p>
        <ul className="grid gap-2">
          {rows.map((c) => (
            <li key={c.id} className="flex min-h-14 items-center justify-between gap-3 rounded-2xl border border-rc-200 bg-white px-4 py-2">
              <span className="font-bold">{c.full_name || 'Sin nombre'}</span>
              {msg && c.phone && <a href={waLink(c.phone, text)} target="_blank" rel="noopener noreferrer" className={buttonClass('soft', 'sm')}>Enviar</a>}
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="grid gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black">Clientes</h1>
          {staff.role === 'admin' && <Link href="/admin/clientes?promo=1" className="font-bold text-rc-700 underline">Enviar promoción</Link>}
        </div>
        <form action="/admin/clientes" className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-ink-soft" aria-hidden />
          <input type="search" name="q" defaultValue={q} placeholder="Nombre o teléfono" aria-label="Buscar clientes" className={cn(controlClass, 'pl-11')} />
        </form>
      </header>

      {rows.length === 0 ? (
        <EmptyState emoji="👥" title="No hay clientes que mostrar" />
      ) : (
        <ul className="divide-y divide-rc-100 rounded-3xl border border-rc-200 bg-white">
          {rows.map((c) => (
            <li key={c.id}>
              <Link href={`/admin/clientes/${c.id}`} className="flex min-h-16 flex-wrap items-center justify-between gap-3 px-5 py-3 hover:bg-rc-50">
                <span>
                  <span className="block text-lg font-extrabold">{c.full_name || 'Sin nombre'}</span>
                  <span className="text-sm text-ink-soft">{c.phone ? formatPhone(c.phone) : 'Sin teléfono'} · desde {formatDate(c.created_at)}</span>
                </span>
                <span className="flex items-center gap-3">
                  {c.role !== 'customer' && <Badge tone="violet">{c.role === 'admin' ? 'Administración' : 'Personal'}</Badge>}
                  <span className="text-lg font-extrabold text-gold-700">{c.points_balance} pts</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

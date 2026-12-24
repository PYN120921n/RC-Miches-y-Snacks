import type { Metadata } from 'next';
import { AdminNav, type NavItem } from '@/components/admin/admin-nav';
import { RealtimeRefresh } from '@/components/admin/realtime-refresh';
import { requireStaff } from '@/lib/auth';

export const metadata: Metadata = { title: { default: 'Panel', template: '%s | Panel RC' }, robots: { index: false, follow: false } };

const STAFF_ITEMS: NavItem[] = [
  { href: '/admin', label: 'Resumen', icon: 'dashboard' },
  { href: '/admin/pedidos', label: 'Pedidos', icon: 'orders' },
  { href: '/admin/pos', label: 'Mostrador', icon: 'pos' },
  { href: '/admin/reparto', label: 'Reparto', icon: 'delivery' },
  { href: '/admin/caja', label: 'Caja', icon: 'cash' },
  { href: '/admin/clientes', label: 'Clientes', icon: 'customers', group: 'Negocio' },
];
const ADMIN_ITEMS: NavItem[] = [
  { href: '/admin/actividad', label: 'Actividad', icon: 'reports', group: 'Negocio' },
  { href: '/admin/productos', label: 'Productos', icon: 'products', group: 'Menú y premios' },
  { href: '/admin/categorias', label: 'Categorías', icon: 'categories', group: 'Menú y premios' },
  { href: '/admin/opciones', label: 'Opciones', icon: 'options', group: 'Menú y premios' },
  { href: '/admin/zonas', label: 'Zonas de envío', icon: 'zones', group: 'Negocio' },
  { href: '/admin/reportes', label: 'Reportes', icon: 'reports', group: 'Negocio' },
  { href: '/admin/configuracion', label: 'Configuración', icon: 'settings', group: 'Negocio' },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireStaff();
  const items = profile.role === 'admin' ? [...STAFF_ITEMS, ...ADMIN_ITEMS] : STAFF_ITEMS;
  return (
    <div className="flex min-h-dvh flex-col bg-rc-50 lg:flex-row">
      <AdminNav items={items} name={profile.full_name.split(' ')[0] || 'Equipo'} role={profile.role === 'admin' ? 'administración' : 'personal'} />
      <main id="contenido" className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
        <div className="mx-auto w-full max-w-6xl"><div className="mb-3 flex justify-end"><RealtimeRefresh /></div>{children}</div>
      </main>
    </div>
  );
}

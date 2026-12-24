import { BottomNav } from '@/components/store/bottom-nav';
import { CartDrawer } from '@/components/store/cart-drawer';
import { Footer } from '@/components/store/footer';
import { Header } from '@/components/store/header';

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header />
      <main id="contenido">{children}</main>
      <Footer />
      <CartDrawer />
      <BottomNav />
    </>
  );
}

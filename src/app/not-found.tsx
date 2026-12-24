import { ButtonLink } from '@/components/ui/button';

export default function NotFound() {
  return (
    <main id="contenido" className="grid min-h-dvh place-items-center bg-rc-50 px-4 text-center">
      <div className="grid justify-items-center gap-4">
        <span aria-hidden className="text-7xl">🍹</span>
        <h1 className="text-4xl font-black">No encontramos esa página</h1>
        <p className="max-w-md text-lg text-ink-soft">Puede que el enlace haya cambiado o que el pedido ya no exista.</p>
        <div className="flex flex-wrap justify-center gap-3">
          <ButtonLink href="/" size="lg">Ir al inicio</ButtonLink>
          <ButtonLink href="/menu" variant="secondary" size="lg">Ver el menú</ButtonLink>
        </div>
      </div>
    </main>
  );
}

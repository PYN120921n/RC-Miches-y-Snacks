'use client';

import { useEffect } from 'react';
import { reportError } from '@/actions/report';
import { Button } from '@/components/ui/button';

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    void reportError(error.message, error.digest, location.pathname);
  }, [error]);
  return (
    <main id="contenido" className="grid min-h-dvh place-items-center bg-rc-50 px-4 text-center">
      <div className="grid justify-items-center gap-4">
        <span aria-hidden className="text-7xl">😵</span>
        <h1 className="text-4xl font-black">Algo salió mal</h1>
        <p className="max-w-md text-lg text-ink-soft">Ya registramos el problema. Intenta de nuevo en un momento.</p>
        {error.digest && <p className="text-sm text-ink-soft">Código: {error.digest}</p>}
        <Button size="lg" onClick={reset}>Intentar de nuevo</Button>
      </div>
    </main>
  );
}

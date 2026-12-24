export default function Loading() {
  return (
    <div role="status" className="mx-auto grid w-full max-w-5xl gap-4 p-4">
      <span className="sr-only">Cargando…</span>
      {[0, 1, 2].map((i) => (
        <div key={i} aria-hidden className="h-28 rounded-2xl bg-ink-soft/10 motion-safe:animate-pulse" />
      ))}
    </div>
  );
}

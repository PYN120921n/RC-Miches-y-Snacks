import type { SVGProps } from 'react';

/** Ícono de gráfica de barras (independiente del nombre exacto en cada versión de lucide-react). */
export function BarChart3Icon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M3 3v18h18" />
      <path d="M8 17V11" />
      <path d="M13 17V7" />
      <path d="M18 17v-4" />
    </svg>
  );
}

import Image from 'next/image';
import { cn, productImageUrl } from '@/lib/utils';

/** Foto del producto o, si no tiene, el emoji de su categoría sobre el color de la categoría. */
export function ProductVisual({
  name,
  image,
  emoji,
  color,
  className,
  sizes = '(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw',
}: {
  name: string;
  image: string | null;
  emoji?: string | null;
  color?: string | null;
  className?: string;
  sizes?: string;
}) {
  const url = productImageUrl(image);
  return (
    <div className={cn('relative grid place-items-center overflow-hidden', className)} style={{ backgroundColor: color ?? '#fad0de' }}>
      {url ? (
        <Image src={url} alt={name} fill sizes={sizes} className="object-cover" />
      ) : (
        <span aria-hidden className="select-none text-6xl leading-none">
          {emoji ?? '🍹'}
        </span>
      )}
    </div>
  );
}

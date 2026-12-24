import { parsePoint } from '@/lib/geo';
import Link from 'next/link';
import { Banknote, Clock, Crown, MapPin, MessageCircle, Truck } from 'lucide-react';
import { ButtonLink } from '@/components/ui/button';
import Image from 'next/image';
import { ProductGrid } from '@/components/store/product-grid';
import { getProfile } from '@/lib/auth';
import { getMenu, getSettings, getZones } from '@/lib/data';
import { SITE_URL } from '@/lib/env';
import { daysSentence, getStoreStatus, weeklyHoursRows } from '@/lib/schedule';
import { cn, formatMXN, formatPhone } from '@/lib/utils';
import { waLink } from '@/lib/whatsapp';

const wrap = 'mx-auto w-full max-w-6xl px-4';

export default async function HomePage() {
  const [settings, { categories, products }, zones, profile] = await Promise.all([getSettings(), getMenu(), getZones(), getProfile()]);
  const { business, appearance, loyalty, fulfillment, payments, hours } = settings;
  const status = getStoreStatus(settings);
  const featured = (products.some((p) => p.is_featured) ? products.filter((p) => p.is_featured) : products).slice(0, 4);
  const rows = weeklyHoursRows(hours);
  const payLabels = [payments.transfer.enabled && 'transferencia', payments.cash.enabled && 'efectivo'].filter(Boolean).join(' o ');

  const places = business.city.split(',').map((s) => s.trim());
  const town = places[0];
  const geo = parsePoint(business.coords);
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FoodEstablishment',
    name: business.name,
    description: business.description,
    url: SITE_URL,
    image: `${SITE_URL}/brand/og.jpg`,
    telephone: `+52${business.phone}`,
    servesCuisine: 'Mexicana',
    priceRange: '$',
    address: { '@type': 'PostalAddress', streetAddress: business.address, addressLocality: town, addressRegion: places.at(-1), postalCode: business.postal_code, addressCountry: 'MX' },
    geo: { '@type': 'GeoCoordinates', latitude: geo.lat, longitude: geo.lng },
    hasMenu: `${SITE_URL}/menu`,
    openingHoursSpecification: Object.entries(hours.weekly).filter(([, d]) => d.open).map(([k, d]) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: DAYS[Number(k)], opens: d.from, closes: d.to })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />

      {/* Portada */}
      <section aria-labelledby="titulo-inicio" className="bg-rc-100">
        <div className={cn(wrap, 'grid items-center gap-8 py-10 md:grid-cols-[1.1fr_0.9fr] md:py-16')}>
          <div className="grid justify-items-start gap-6">
            <p className="inline-flex items-center gap-2 rounded-full border border-rc-200 bg-white px-4 py-2 text-sm font-extrabold text-rc-900">
              <span aria-hidden className={cn('size-2.5 rounded-full', status.open ? 'bg-emerald-600' : 'bg-amber-500')} />
              {status.text}
            </p>
            <h1 id="titulo-inicio" className="text-4xl font-black leading-[1.05] sm:text-5xl lg:text-6xl">
              {appearance.hero_title}
              <span className="mt-3 block text-xl font-bold">Micheladas y snacks en {town}</span>
            </h1>
            <p className="max-w-xl text-lg text-ink-soft">{appearance.hero_subtitle}</p>
            <div className="flex flex-wrap gap-3">
              <ButtonLink href="/menu" size="lg">
                Pedir ahora
              </ButtonLink>
            </div>
          </div>
          <Image src="/brand/portada.webp" alt={`${business.name}: micheladas y botanas`} width={1000} height={1000} priority sizes="(min-width: 768px) 450px, 100vw" className="mx-auto w-full max-w-md rounded-3xl shadow-lift" />
        </div>
      </section>

      {/* Datos clave */}
      <section aria-label="Datos del servicio" className="border-y border-rc-200 bg-white">
        <dl className={cn(wrap, 'grid divide-rc-200 py-2 md:grid-cols-3 md:divide-x')}>
          <div className="flex items-start gap-3 py-4 md:px-6 md:first:pl-0">
            <Truck className="mt-1 size-6 shrink-0 text-rc-600" aria-hidden />
            <div>
              <dt className="font-extrabold text-rc-900">Envíos a domicilio</dt>
              <dd className="text-ink-soft">
                {fulfillment.delivery.enabled && zones.length > 0
                  ? `${zones.map((z) => z.name).join(', ')}. Entregamos ${daysSentence(fulfillment.delivery.days)}.`
                  : 'Por ahora solo para recoger en tienda.'}
              </dd>
            </div>
          </div>
          <div className="flex items-start gap-3 py-4 md:px-6">
            <Banknote className="mt-1 size-6 shrink-0 text-rc-600" aria-hidden />
            <div>
              <dt className="font-extrabold text-rc-900">Paga fácil</dt>
              <dd className="text-ink-soft">Con {payLabels || 'efectivo'}. No necesitas tarjeta ni pagar en línea.</dd>
            </div>
          </div>
          <div className="flex items-start gap-3 py-4 md:px-6 md:last:pr-0">
            <MapPin className="mt-1 size-6 shrink-0 text-rc-600" aria-hidden />
            <div>
              <dt className="font-extrabold text-rc-900">Recoge en tienda</dt>
              <dd className="text-ink-soft">
                {business.address}, {business.city}.
              </dd>
            </div>
          </div>
        </dl>
      </section>

      {/* Categorías */}
      {categories.length > 0 && (
        <section aria-labelledby="titulo-categorias" className={cn(wrap, 'py-12')}>
          <h2 id="titulo-categorias" className="mb-6 text-3xl font-extrabold">
            ¿Qué se te antoja?
          </h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {categories.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/menu#cat-${c.id}`}
                  className="flex h-full min-h-28 flex-col justify-between gap-3 rounded-3xl p-4 transition-transform hover:-translate-y-0.5"
                  style={{ backgroundColor: c.color }}
                >
                  <span aria-hidden className="text-4xl">
                    {c.emoji}
                  </span>
                  <span className="text-lg font-extrabold leading-tight text-rc-900">{c.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Favoritos */}
      {featured.length > 0 && (
        <section aria-labelledby="titulo-favoritos" className={cn(wrap, 'pb-12')}>
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <h2 id="titulo-favoritos" className="text-3xl font-extrabold">
              Los favoritos de la casa
            </h2>
            <Link href="/menu" className="min-h-11 py-2 font-extrabold text-rc-700 underline-offset-4 hover:underline">
              Ver todo el menú
            </Link>
          </div>
          <ProductGrid products={featured} categories={categories} canRedeem={!!profile && loyalty.enabled} pointsBalance={profile?.points_balance ?? 0} />
        </section>
      )}

      {/* Lealtad */}
      {loyalty.enabled && (
        <section aria-labelledby="titulo-puntos" className="bg-rc-600 text-white">
          <div className={cn(wrap, 'grid items-center gap-6 py-12 md:grid-cols-[auto_1fr_auto]')}>
            <Crown className="size-14 text-gold-300" aria-hidden />
            <div className="grid gap-2">
              <h2 id="titulo-puntos" className="text-3xl font-extrabold text-white">
                Con {loyalty.program_name}, tu antojo sale gratis
              </h2>
              <p className="max-w-2xl text-rc-100">
                Ganas 1 punto por cada {formatMXN(loyalty.pesos_per_point)} que compras y los cambias por productos del menú.
                {loyalty.welcome_points > 0 && ` Al crear tu cuenta te regalamos ${loyalty.welcome_points} puntos.`}
              </p>
            </div>
            <ButtonLink href={profile ? '/recompensas' : '/registro'} size="lg" className="bg-white! text-rc-800! hover:bg-rc-100! active:bg-rc-200!">
              {profile ? 'Ver mis premios' : 'Crear mi cuenta'}
            </ButtonLink>
          </div>
        </section>
      )}
      {/* Cómo pedir y cobertura */}
      <section aria-labelledby="titulo-pedir" className={cn(wrap, 'grid gap-6 py-14')}>
        <h2 id="titulo-pedir" className="text-3xl font-extrabold">Cómo pedir en {places.slice(0, -1).join(' y ')}</h2>
        <ol className="grid gap-6 md:grid-cols-3">
          {[['Elige tus antojos', 'Micheladas, Sabritas, charritos, fruta y gomitas preparadas.'], ['Marca tu casa', 'Pon el pin en tu puerta o usa la ubicación de tu teléfono.'], ['Recibe o recoge', 'Te lo llevamos a domicilio o pasas por él a la tienda.']].map(([t, d]) => (
            <li key={t}><h3 className="text-xl font-extrabold">{t}</h3><p className="text-ink-soft">{d}</p></li>
          ))}
        </ol>
      </section>

      {/* Visítanos */}
      <section aria-labelledby="titulo-visita" className="border-t border-rc-200 bg-white">
        <div className={cn(wrap, 'grid gap-10 py-14 md:grid-cols-2')}>
          <div className="grid content-start gap-4">
            <h2 id="titulo-visita" className="text-3xl font-extrabold">
              Visítanos o escríbenos
            </h2>
            <p className="flex items-start gap-3 text-lg">
              <MapPin className="mt-1 size-5 shrink-0 text-rc-600" aria-hidden />
              <span>
                {business.address}
                <br />
                {business.city}
              </span>
            </p>
            <div className="flex flex-wrap gap-3">
              <a
                href={waLink(business.phone, `Hola ${business.name}, tengo una pregunta.`)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-emerald-700 px-5 font-extrabold text-white hover:bg-emerald-800"
              >
                <MessageCircle className="size-5" aria-hidden />
                WhatsApp {formatPhone(business.phone)}
              </a>
              {business.maps_url && (
                <a href={business.maps_url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-rc-200 px-5 font-extrabold text-rc-800 hover:bg-rc-100">
                  <MapPin className="size-5" aria-hidden />
                  Ver en el mapa
                </a>
              )}
            </div>
          </div>
          <div>
            <h3 className="mb-3 flex items-center gap-2 text-xl font-extrabold">
              <Clock className="size-5 text-rc-600" aria-hidden />
              Horario
            </h3>
            <table className="w-full text-left">
              <caption className="sr-only">Horario semanal</caption>
              <tbody className="divide-y divide-rc-100">
                {rows.map((r) => (
                  <tr key={r.day}>
                    <th scope="row" className="py-2 pr-4 font-bold">
                      {r.day}
                    </th>
                    <td className={cn('py-2', !r.open && 'text-ink-soft')}>{r.text}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </>
  );
}

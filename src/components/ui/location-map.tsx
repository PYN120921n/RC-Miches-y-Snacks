'use client';
import { useEffect, useRef, useState } from 'react';
import type { Map, Marker } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { routeUrl, type Point } from '@/lib/geo';

/** Mapa de OpenStreetMap. Con `onChange` el pin se puede mover; sin él es de solo lectura. */
export function LocationMap({ value, center, onChange }: { value: Point | null; center: Point; onChange?: (p: Point) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const ref = useRef<{ map: Map; pin: Marker } | null>(null);
  const change = useRef(onChange);
  const initial = useRef(value ?? center);
  const [msg, setMsg] = useState('');
  const editable = !!onChange;
  useEffect(() => { change.current = onChange; });
  const emit = (p: Point) => change.current?.({ lat: +p.lat.toFixed(6), lng: +p.lng.toFixed(6) });

  useEffect(() => {
    let dead = false;
    import('leaflet').then((L) => {
      if (dead || !box.current) return;
      const map = L.map(box.current, { scrollWheelZoom: false }).setView(initial.current, 16);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(map);
      // Pin propio: evita los iconos rotos de Leaflet al empaquetar.
      const icon = L.divIcon({ html: '📍', className: 'text-4xl leading-none', iconSize: [36, 36], iconAnchor: [18, 34] });
      const pin = L.marker(initial.current, { icon, draggable: editable, title: 'Punto de entrega' }).addTo(map);
      if (editable) {
        pin.on('dragend', () => emit(pin.getLatLng()));
        map.on('click', (e) => { pin.setLatLng(e.latlng); emit(e.latlng); });
      }
      ref.current = { map, pin };
    }).catch(() => setMsg('No se pudo cargar el mapa. Escribe bien tus referencias.'));
    return () => { dead = true; ref.current?.map.remove(); ref.current = null; };
  }, [editable]);

  function locate() {
    if (!navigator.geolocation) return setMsg('Tu teléfono no permite ubicarte. Toca el mapa.');
    setMsg('Buscando tu ubicación…');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const p = { lat: coords.latitude, lng: coords.longitude };
        ref.current?.pin.setLatLng(p);
        ref.current?.map.setView(p, 18);
        emit(p);
        setMsg(coords.accuracy > 50 ? 'Ubicación aproximada: ajusta el pin a tu puerta.' : 'Revisa que el pin esté en tu puerta.');
      },
      (e) => setMsg(e.code === 1 ? 'No diste permiso. Toca el mapa para marcar tu casa.' : 'No pudimos ubicarte. Toca el mapa para marcar tu casa.'),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  return (
    <div className="grid gap-2">
      {editable && <button type="button" onClick={locate} className="min-h-11 rounded-full bg-rc-900 px-5 font-bold text-white">📍 Usar mi ubicación actual</button>}
      <div ref={box} role="region" aria-label="Mapa del punto de entrega" className="isolate h-64 rounded-2xl border border-rc-200" />
      {editable && <p aria-live="polite" className="text-sm text-ink-soft">{msg || (value ? '✅ Ubicación marcada.' : 'Toca el mapa o arrastra el pin hasta tu puerta.')}</p>}
    </div>
  );
}

export function OrderPoint(p: Point) {
  return (
    <div className="grid gap-2">
      <LocationMap value={p} center={p} />
      <a href={routeUrl(p)} target="_blank" rel="noopener noreferrer" className="grid min-h-11 place-items-center rounded-full bg-rc-900 px-5 font-bold text-white">🗺️ Abrir ruta en Google Maps</a>
    </div>
  );
}

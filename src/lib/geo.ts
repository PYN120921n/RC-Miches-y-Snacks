export type Point = { lat: number; lng: number };

/** Lee "lat, lng" tal como lo copia Google Maps; si falta, usa el centro de Tixkuncheil. */
export function parsePoint(s?: string): Point {
  const [lat, lng] = (s ?? '').split(',').map(Number);
  return lat && lng ? { lat, lng } : { lat: 21.0799, lng: -89.3976 };
}

export const routeUrl = (p: Point) => `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`;

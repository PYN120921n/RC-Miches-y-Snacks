/** Para monitores de disponibilidad: confirma que la aplicación responde. */
export const dynamic = 'force-dynamic';
export function GET() {
  return Response.json({ status: 'ok' }, { headers: { 'Cache-Control': 'no-store' } });
}

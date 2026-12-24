/** Mensajes de la base de datos: los que lanzamos nosotros (P0001 / 42501) ya están en español para el usuario. */
export function dbMessage(
  error: { code?: string; message: string } | null | undefined,
  fallback = 'No pudimos completar la acción. Inténtalo de nuevo.',
): string {
  if (!error) return fallback;
  if (error.code === 'P0001' || error.code === '42501') return error.message;
  console.error('[db]', error.code, error.message);
  return fallback;
}

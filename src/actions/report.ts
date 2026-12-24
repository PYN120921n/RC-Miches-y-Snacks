'use server';

/** Deja el fallo del navegador en los logs del servidor (Vercel → Logs). */
export async function reportError(message: string, digest: string | undefined, path: string) {
  console.error('[cliente]', String(path).slice(0, 120), String(digest ?? ''), String(message).slice(0, 300));
}

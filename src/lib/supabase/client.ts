import { createBrowserClient } from '@supabase/ssr';
import { publicEnv } from '@/lib/env';

export function createClient() {
  const { url, anon } = publicEnv();
  return createBrowserClient(url, anon);
}

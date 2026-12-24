import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/env';

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return ['', '/menu', '/recompensas', '/privacidad', '/terminos'].map((path) => ({
    url: `${SITE_URL}${path}`,
    lastModified: now,
    changeFrequency: path === '' || path === '/menu' ? 'daily' : 'monthly',
    priority: path === '' ? 1 : path === '/menu' ? 0.9 : 0.5,
  }));
}

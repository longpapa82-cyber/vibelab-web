import type { MetadataRoute } from 'next';
import { ORIGIN } from '@/lib/site';

/**
 * robots.txt — 실제 origin 기준(M-12). 공개 경로는 색인 허용, 계정·인증·헬스는 차단.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/settings', '/activity', '/saved', '/admin', '/login', '/signup', '/consent', '/health'],
    },
    sitemap: `${ORIGIN}/sitemap.xml`,
    host: ORIGIN,
  };
}

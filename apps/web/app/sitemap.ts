/**
 * 동적 sitemap — 기존 정적 build-sitemap.mjs 대체(ISR 전환, 설계 C3).
 * /post/{id}·/u/{id} URL 스킴 유지 → 기존 색인·공유 링크 호환.
 */
import type { MetadataRoute } from 'next';
import { createClient } from '@/lib/supabase/server';
import { listPage } from '@vibelab/core/postService';
import { ORIGIN } from '@/lib/site';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const db = await createClient();

  // 최신 작품 수집(여러 페이지 순회 — 과도 방지 상한 5페이지).
  const posts: { id: string; authorId: string; createdAt: string }[] = [];
  let cursor: string | null = null;
  for (let i = 0; i < 5; i++) {
    const page = await listPage(db, cursor);
    posts.push(...page.items.map((p) => ({ id: p.id, authorId: p.authorId, createdAt: p.createdAt })));
    if (!page.nextCursor) break;
    cursor = page.nextCursor;
  }

  const postUrls: MetadataRoute.Sitemap = posts.map((p) => {
    const d = new Date(p.createdAt); // 파싱 실패(널/비정상) 시 lastModified 생략
    return {
      url: `${ORIGIN}/post/${p.id}`,
      ...(Number.isNaN(d.getTime()) ? {} : { lastModified: d }),
      changeFrequency: 'daily' as const,
      priority: 0.8,
    };
  });

  const makerUrls: MetadataRoute.Sitemap = [...new Set(posts.map((p) => p.authorId))].map((id) => ({
    url: `${ORIGIN}/u/${id}`,
    changeFrequency: 'weekly',
    priority: 0.7,
  }));

  return [
    { url: ORIGIN, changeFrequency: 'weekly', priority: 1.0 },
    { url: `${ORIGIN}/explore`, changeFrequency: 'daily', priority: 0.6 },
    ...postUrls,
    ...makerUrls,
  ];
}

/**
 * 저장한 작품 — 북마크 목록. 로그인 필수.
 */
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { listSaved } from '@vibelab/core/postService';
import { MasonryGrid } from '@/components/MasonryGrid';
import { EmptyState } from '@/components/EmptyState';

export const metadata: Metadata = { title: '저장한 작품 — VibeLab', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function SavedPage() {
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect('/login?next=/saved');

  const posts = await listSaved(db);

  return (
    <main style={{ maxWidth: 1100, margin: '0 auto', padding: 'var(--space-gutter)' }}>
      <p className="page-kicker">COLLECTION</p>
      <h1 className="page-heading">저장한 작품</h1>
      {posts.length > 0 ? (
        <MasonryGrid posts={posts} />
      ) : (
        <EmptyState
          icon="☆"
          text="아직 저장한 작품이 없어요. 마음에 드는 작품을 저장해두면 여기 모여요."
          ctaLabel="작품 둘러보기"
          ctaHref="/explore"
        />
      )}
    </main>
  );
}

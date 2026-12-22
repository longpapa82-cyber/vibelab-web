/**
 * 홈 — 로그인 분기(설계 home-revamp).
 * 비로그인: 랜딩(히어로·기능·사용법·쇼케이스·CTA).
 * 로그인: 앱설치 배너 + 무한스크롤 피드.
 */
import type { Metadata } from 'next';
import { Suspense } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { listPage, listFollowing } from '@vibelab/core/postService';
import { Feed } from '@/components/Feed';
import { MasonryGrid } from '@/components/MasonryGrid';
import { FeedTabs } from '@/components/home/FeedTabs';
import { EmptyState } from '@/components/EmptyState';
import { Landing } from '@/components/home/Landing';
import { Footer } from '@/components/home/Sections';
import { AppInstallBanner } from '@/components/home/AppInstallBanner';
import { SITE } from '@/lib/site-content';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'VibeLab — AI로 만든 작품을 공유하는 곳',
  description: SITE.description,
  openGraph: {
    title: 'VibeLab — AI로 만든 작품을 공유하는 곳',
    description: SITE.description,
    type: 'website',
  },
};

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();

  // ── 로그인: 앱설치 배너 + 탭(전체/팔로잉) 피드 ──
  if (user) {
    const { tab } = await searchParams;
    const isFollowing = tab === 'following';

    return (
      <>
        <main style={{ maxWidth: 1100, margin: '0 auto', padding: 'var(--space-gutter)' }}>
          <AppInstallBanner />
          <header style={{ margin: '0.5rem 0 1.25rem' }}>
            <h1
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'var(--text-headline)',
                letterSpacing: '-0.02em',
                margin: 0,
              }}
            >
              {isFollowing ? '팔로잉' : '오늘의 작품'}
            </h1>
            <p style={{ color: 'var(--color-ink-soft)', margin: '0.3em 0 0' }}>
              {isFollowing ? (
                '내가 팔로우한 메이커들의 새 작품이에요.'
              ) : (
                <>
                  새 작품을 구경하고, 마음에 들면 응원해주세요.{' '}
                  <Link href="/submit" style={{ color: 'var(--color-accent)', fontWeight: 600 }}>
                    내 작품 올리기 →
                  </Link>
                </>
              )}
            </p>
          </header>

          {/* useSearchParams 사용 — Next 15 prerender 시 CSR bailout 을 Suspense 로 경계화(공식 권고) */}
          <Suspense fallback={<div className="feed-tabs-skeleton" aria-hidden />}>
            <FeedTabs />
          </Suspense>

          {isFollowing ? (
            <FollowingFeed db={db} />
          ) : (
            <AllFeed db={db} />
          )}
        </main>
        <Footer />
      </>
    );
  }

  // ── 비로그인: 랜딩 (히어로 배경 작품 스크롤 + 쇼케이스) ──
  const { items } = await listPage(db);
  return (
    <>
      <Landing posts={items} />
      <Footer />
    </>
  );
}

/** 전체 피드 — 무한스크롤(커서). */
async function AllFeed({ db }: { db: Awaited<ReturnType<typeof createClient>> }) {
  const { items, nextCursor } = await listPage(db);
  return <Feed initialPosts={items} initialCursor={nextCursor} />;
}

/** 팔로잉 피드 — 팔로우한 작성자 작품(최신). 비면 탐색 유도. */
async function FollowingFeed({ db }: { db: Awaited<ReturnType<typeof createClient>> }) {
  const posts = await listFollowing(db);
  if (posts.length === 0) {
    return (
      <EmptyState
        icon="✧"
        text="아직 팔로우한 메이커가 없어요. 마음에 드는 작품의 메이커를 팔로우하면 여기 모여요."
        ctaLabel="작품 탐색하기"
        ctaHref="/explore"
      />
    );
  }
  // 팔로잉은 커서 페이지네이션 없이 최신 N개(앱 동일) — featured 없이 균일 그리드.
  return <MasonryGrid posts={posts} />;
}

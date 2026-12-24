/**
 * 홈 — 로그인 분기(설계 home-revamp).
 * 비로그인: 랜딩(히어로·기능·사용법·쇼케이스·CTA).
 * 로그인: 앱설치 배너 + 무한스크롤 피드.
 */
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { createClient } from '@/lib/supabase/server';
import { listPage, listFollowing, rankings, rankBadges } from '@vibelab/core/postService';
import { Feed } from '@/components/Feed';
import { MasonryGrid } from '@/components/MasonryGrid';
import { FeedTabs } from '@/components/home/FeedTabs';
import { FeedHeader } from '@/components/home/FeedHeader';
import { TrendingStrip } from '@/components/home/TrendingStrip';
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

          {/* "지금 뜨는 작품" — 랭킹 전면화(P0-2). 피드와 독립 스트리밍(Suspense)이라 느려도 피드 먼저. */}
          <Suspense fallback={null}>
            <TrendingSection db={db} />
          </Suspense>

          <FeedHeader isFollowing={isFollowing} />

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

/**
 * "지금 뜨는 작품" 데이터 — daily → weekly → all 폴백.
 * 신선한 랭킹(daily/weekly) 우선, 둘 다 비면(초기엔 작품이 오래돼 시간랭킹 0일 수 있음)
 * 전체 인기작(all)으로 폴백 → 사용자가 항상 "인기작"을 본다.
 * TrendingStrip 이 MIN_ITEMS 미만이면 자체적으로 null 렌더(조건부 노출).
 * 랭킹 조회 실패가 홈 전체를 깨지 않도록 격리(발견 기능은 보조).
 */
async function TrendingSection({ db }: { db: Awaited<ReturnType<typeof createClient>> }) {
  try {
    let period: 'daily' | 'weekly' | 'monthly' | 'all' = 'daily';
    let posts = await rankings(db, 'daily');
    if (posts.length < 4) {
      period = 'weekly';
      posts = await rankings(db, 'weekly');
    }
    if (posts.length < 4) {
      period = 'monthly';
      posts = await rankings(db, 'monthly');
    }
    if (posts.length < 4) {
      period = 'all';
      posts = await rankings(db, 'all');
    }
    return <TrendingStrip posts={posts} period={period} />;
  } catch {
    return null; // 랭킹 미산출/오류 시 조용히 생략 — 피드는 정상 동작
  }
}

/** 전체 피드 — 무한스크롤(커서). 첫 작품(featured)의 실제 랭킹 배지 조회해 주입(P1-2). */
async function AllFeed({ db }: { db: Awaited<ReturnType<typeof createClient>> }) {
  const { items, nextCursor } = await listPage(db);
  let featuredBadge;
  if (items[0]) {
    try {
      const badges = await rankBadges(db, [items[0].id]);
      featuredBadge = badges[items[0].id];
    } catch {
      /* 배지 조회 실패는 무시 — 피드는 정상 */
    }
  }
  return <Feed initialPosts={items} initialCursor={nextCursor} featuredBadge={featuredBadge} />;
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

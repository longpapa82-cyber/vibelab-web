'use client';

/**
 * 피드 — SSR 초기 페이지를 받아 클라에서 "더보기"로 이어붙임(커서 페이지네이션).
 * 서버 액션 loadMorePosts 사용(react-query 미도입, 경량). 무한스크롤은 IntersectionObserver.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Post } from '@vibelab/core/types';
import type { RankBadge } from '@vibelab/core/postService';
import { loadMorePosts } from '@/app/actions';
import { MasonryGrid } from './MasonryGrid';
import { FeaturedCard } from './FeaturedCard';

interface FeedProps {
  initialPosts: Post[];
  initialCursor: string | null;
  /** 상단 대형 featured 카드 노출(피드 첫 작품). 기본 true. */
  featured?: boolean;
  /** featured 작품의 실제 랭킹 배지(서버 조회, 없으면 배지 미표시). */
  featuredBadge?: RankBadge;
}

export function Feed({ initialPosts, initialCursor, featured = true, featuredBadge }: FeedProps) {
  const [posts, setPosts] = useState(initialPosts);
  const [cursor, setCursor] = useState(initialCursor);
  const [loading, setLoading] = useState(false);
  const loadingRef = useRef(false); // 동시 2중 페치 방지(콜백 안정성 — loading state 를 deps 에 넣지 않음)
  const sentinel = useRef<HTMLDivElement>(null);

  const loadMore = useCallback(async () => {
    if (loadingRef.current || cursor === null) return;
    loadingRef.current = true;
    setLoading(true);
    try {
      const page = await loadMorePosts(cursor);
      // id 중복 방지(ISR 경계·동시삽입 대비)
      setPosts((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...prev, ...page.items.filter((p) => !seen.has(p.id))];
      });
      setCursor(page.nextCursor);
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }, [cursor]); // loading 제거 — ref 로 추적해 observer 재생성·더블페치 방지

  useEffect(() => {
    const el = sentinel.current;
    if (!el || cursor === null) return;
    const io = new IntersectionObserver(
      (entries) => entries[0]?.isIntersecting && loadMore(),
      { rootMargin: '400px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [loadMore, cursor]);

  // featured = 첫 작품 대형, 나머지 마소나리
  const feat = featured ? posts[0] : null;
  const rest = feat ? posts.slice(1) : posts;

  return (
    <>
      {feat ? <FeaturedCard post={feat} badge={featuredBadge} /> : null}
      <MasonryGrid posts={rest} />
      {cursor !== null ? (
        <div ref={sentinel}>
          {loading ? (
            <div className="loading-state">
              <span className="loading-spinner" aria-hidden />
              불러오는 중…
            </div>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

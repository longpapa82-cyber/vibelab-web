'use client';

import { useState } from 'react';
import type { Post } from '@vibelab/core/types';
import { fetchRankings, loadMorePosts } from '@/app/actions';
import { MasonryGrid } from '@/components/MasonryGrid';
import { EmptyState } from '@/components/EmptyState';
import './explore.css';

type Tab = 'latest' | 'daily' | 'weekly' | 'monthly' | 'all';
const TABS: { key: Tab; label: string }[] = [
  { key: 'latest', label: '최신' },
  { key: 'daily', label: '오늘' },
  { key: 'weekly', label: '이번 주' },
  { key: 'monthly', label: '이번 달' },
  { key: 'all', label: '전체' },
];

export function ExploreTabs({ initialLatest }: { initialLatest: Post[] }) {
  const [active, setActive] = useState<Tab>('latest');
  const [cache, setCache] = useState<Record<Tab, Post[] | undefined>>({
    latest: initialLatest,
    daily: undefined,
    weekly: undefined,
    monthly: undefined,
    all: undefined,
  });
  const [loading, setLoading] = useState(false);

  async function select(tab: Tab) {
    setActive(tab);
    if (cache[tab]) return; // 이미 로드됨
    setLoading(true);
    try {
      // 랭킹 미산출(rankings 비었음) 대비 — '최신'은 listPage 로 항상 채워짐.
      const posts =
        tab === 'latest' ? (await loadMorePosts(null)).items : await fetchRankings(tab);
      setCache((c) => ({ ...c, [tab]: posts }));
    } finally {
      setLoading(false);
    }
  }

  const posts = cache[active];
  return (
    <>
      <div className="ex-tabs" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={active === t.key}
            className={`ex-tab${active === t.key ? ' ex-tab-on' : ''}`}
            onClick={() => select(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>
      {loading && !posts ? (
        <div className="loading-state">
          <span className="loading-spinner" aria-hidden />
          불러오는 중…
        </div>
      ) : posts && posts.length > 0 ? (
        <MasonryGrid posts={posts} />
      ) : (
        <EmptyState
          icon={active === 'latest' ? '✦' : '🏆'}
          text={
            active === 'latest'
              ? '아직 등록된 작품이 없어요. 첫 작품의 주인공이 되어보세요.'
              : '아직 랭킹이 산출되지 않았어요. 최신 탭에서 작품을 둘러보세요.'
          }
          ctaLabel={active === 'latest' ? '작품 올리기' : undefined}
          ctaHref={active === 'latest' ? '/submit' : undefined}
        />
      )}
    </>
  );
}

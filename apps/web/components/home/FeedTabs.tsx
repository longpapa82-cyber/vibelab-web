'use client';

/**
 * 홈 피드 탭 — 전체 / 팔로잉. URL 쿼리(?tab) 를 state 로 사용(공유·새로고침 유지, SSR 분기).
 * 활성 탭은 pathname+search 로 판별. 앱의 홈/팔로잉 토글 계승.
 */
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import './feed-tabs.css';

const TABS = [
  { key: 'all', label: '전체', href: '/' },
  { key: 'following', label: '팔로잉', href: '/?tab=following' },
] as const;

export function FeedTabs() {
  const sp = useSearchParams();
  const active = sp.get('tab') === 'following' ? 'following' : 'all';

  return (
    <div className="feed-tabs" role="tablist" aria-label="피드 전환">
      {TABS.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          role="tab"
          aria-selected={active === t.key}
          className={`feed-tab${active === t.key ? ' feed-tab-on' : ''}`}
          scroll={false}
        >
          {t.label}
        </Link>
      ))}
    </div>
  );
}

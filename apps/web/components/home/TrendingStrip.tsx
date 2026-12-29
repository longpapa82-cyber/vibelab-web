/**
 * "지금 뜨는 작품" 스트립 — 발견·인기작 고도화 P0-2.
 * 홈 상단에 랭킹(daily→weekly 폴백)을 가로 스크롤로 전면 노출.
 * 순위 번호 + 좋아요/댓글 수(소셜 증명)로 "그냥 보이기만" 하던 피드와 차별화.
 *
 * 설계 원칙(claudedocs/DISCOVERY-ENHANCEMENT-PLAN.md):
 *   · PH "홈 자체가 랭킹", "숫자가 소셜 증명".
 *   · 정직한 조건부 노출: 랭킹 작품이 MIN_ITEMS 미만이면 숨김(작품 적을 때 "Top N = 전체" 회피).
 *     daily 비면 weekly 폴백 → 그것도 부족하면 null(피드만).
 */
import Link from 'next/link';
import type { Post } from '@vibelab/core/types';
import './trending-strip.css';

const MIN_ITEMS = 4; // 이보다 적으면 "랭킹"의 의미가 없어 숨김(전체 목록과 동일해짐)
const MAX_ITEMS = 10;

const TITLES: Record<'daily' | 'weekly' | 'monthly' | 'all', string> = {
  daily: '오늘 뜨는 작품',
  weekly: '이번 주 인기 작품',
  monthly: '이번 달 인기 작품',
  all: '인기 작품',
};

export function TrendingStrip({
  posts,
  period = 'daily',
  excludeId,
}: {
  posts: Post[];
  period?: 'daily' | 'weekly' | 'monthly' | 'all';
  /** Build of the Week 로 이미 전면 노출된 작품 — 스트립에서 제외(중복 방지). */
  excludeId?: string;
}) {
  const filtered = excludeId ? posts.filter((p) => p.id !== excludeId) : posts;
  if (filtered.length < MIN_ITEMS) return null;
  const items = filtered.slice(0, MAX_ITEMS);
  const title = TITLES[period];

  return (
    <section className="ts" aria-labelledby="ts-heading">
      <div className="ts-head">
        <div className="ts-head-text">
          <p className="ts-eyebrow">
            <span className="ts-eyebrow-rule" aria-hidden />
            TRENDING
          </p>
          <h2 id="ts-heading" className="ts-title">
            {title}
          </h2>
        </div>
        <Link href="/explore" className="ts-more">
          전체 랭킹 →
        </Link>
      </div>
      <ol className="ts-rail" role="list">
        {items.map((post) => (
          <li key={post.id} className="ts-item">
            {/* 순위 숫자 제거(D1-H02): Build 작품 제외 후 i+1 을 순위로 쓰면 실제 랭킹과 달라
                거짓 "N위"가 됨. "지금 뜨는 작품"은 인기순 목록이면 충분하므로 순위 주장 제거. */}
            <Link href={`/post/${post.id}`} className="ts-card" aria-label={post.title}>
              <div className="ts-thumb">
                {post.img ? (
                  // eslint-disable-next-line @next/next/no-img-element -- UGC 외부 썸네일
                  <img src={post.img} alt="" loading="lazy" width={320} height={200} />
                ) : (
                  <div className="ts-ph" aria-hidden>
                    {(post.title.trim()[0] ?? '?').toUpperCase()}
                  </div>
                )}
              </div>
              <div className="ts-body">
                <h3 className="ts-name">{post.title}</h3>
                <div className="ts-stats" aria-hidden>
                  <span>♥ {post.votes}</span>
                  <span>💬 {post.comments}</span>
                </div>
              </div>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

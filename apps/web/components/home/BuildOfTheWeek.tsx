/**
 * "이번 기간의 Build" — 발견·고도화 P2(주간 이벤트).
 * 1위 작품 1개를 영예롭게 전면에 모심(트렌딩 스트립=여러개 발견 ↔ 이 섹션=1위 보상·동기부여).
 * 메이커가 "나도 1위 하고 싶다"는 참여 동기를 유발.
 *
 * 유연한 기간: weekly 1위 있으면 '이번 주', 없으면 monthly 1위로 폴백('이번 달').
 * (작품이 적어 weekly 비는 초기엔 monthly로, 작품 늘면 자연히 weekly로 전환 — 빈 화면 없음)
 */
import Link from 'next/link';
import type { Post } from '@vibelab/core/types';
import './build-of-week.css';

const PERIOD_LABEL: Record<'weekly' | 'monthly', string> = {
  weekly: '이번 주',
  monthly: '이번 달',
};

export function BuildOfTheWeek({
  post,
  period,
}: {
  post: Post;
  period: 'weekly' | 'monthly';
}) {
  const label = PERIOD_LABEL[period];

  return (
    <section className="botw" aria-labelledby="botw-heading">
      <Link href={`/post/${post.id}`} className="botw-card" aria-label={`${label}의 Build: ${post.title}`}>
        <div className="botw-media">
          {post.img ? (
            // eslint-disable-next-line @next/next/no-img-element -- UGC 외부 썸네일
            <img src={post.img} alt="" loading="eager" width={1200} height={630} />
          ) : (
            <div className="botw-ph" aria-hidden>
              {(post.title.trim()[0] ?? '?').toUpperCase()}
            </div>
          )}
          <div className="botw-scrim" aria-hidden />
          <div className="botw-body">
            <p className="botw-eyebrow">
              <span className="botw-trophy" aria-hidden>🏆</span>
              {label}의 Build
            </p>
            <h2 id="botw-heading" className="botw-title">
              {post.title}
            </h2>
            {post.tagline ? <p className="botw-tagline">{post.tagline}</p> : null}
            <div className="botw-meta">
              <span className="botw-maker">
                {post.makerImg ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="botw-avatar" src={post.makerImg} alt="" width={24} height={24} />
                ) : (
                  <span className="botw-avatar" aria-hidden>
                    {(post.maker.trim()[0] ?? '?').toUpperCase()}
                  </span>
                )}
                {post.maker}
              </span>
              <span className="botw-stats" aria-hidden>
                <span>♥ {post.votes}</span>
                <span>💬 {post.comments}</span>
              </span>
            </div>
          </div>
        </div>
      </Link>
    </section>
  );
}

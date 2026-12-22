import Link from 'next/link';
import type { Post } from '@vibelab/core/types';
import './featured.css';

function initial(name: string): string {
  return (name.trim()[0] ?? '?').toUpperCase();
}

/** 대표 작품 대형 카드 — 그라데이션 scrim + 제목 오버레이(앱 featured 재현). */
export function FeaturedCard({ post }: { post: Post }) {
  return (
    <Link href={`/post/${post.id}`} className="fc" aria-label={post.title}>
      <div className="fc-media">
        {post.img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={post.img} alt="" loading="eager" />
        ) : (
          <div className="fc-ph" aria-hidden>
            {initial(post.title)}
          </div>
        )}
        <div className="fc-scrim" aria-hidden />
        <div className="fc-overlay">
          <div className="fc-badges">
            <span className="fc-type">{post.type}</span>
            <span className="fc-feat">오늘의 추천</span>
          </div>
          <h2 className="fc-title">{post.title}</h2>
          {post.tagline ? <p className="fc-tagline">{post.tagline}</p> : null}
          <div className="fc-meta">
            <span className="fc-maker">
              {post.makerImg ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="fc-avatar" src={post.makerImg} alt="" width={26} height={26} />
              ) : (
                <span className="fc-avatar" aria-hidden>
                  {initial(post.maker)}
                </span>
              )}
              {post.maker}
            </span>
            <span className="fc-stats">
              <span>♥ {post.votes}</span>
              <span>💬 {post.comments}</span>
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}

'use client';

import Link from 'next/link';
import { useRef } from 'react';
import type { Post } from '@vibelab/core/types';
import type { RankBadge } from '@vibelab/core/postService';
import './featured.css';

function initial(name: string): string {
  return (name.trim()[0] ?? '?').toUpperCase();
}

const MAX_DEG = 5; // 최대 기울임(과하지 않게)

/** 대표 작품 대형 카드 — scrim+제목 오버레이 + 마우스 추적 3D 틸트(촉각 깊이). */
export function FeaturedCard({ post, badge }: { post: Post; badge?: RankBadge }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const raf = useRef<number | null>(null);

  function onMove(e: React.PointerEvent<HTMLAnchorElement>) {
    if (e.pointerType !== 'mouse') return; // 터치 제외
    const el = ref.current;
    if (!el) return;
    if (raf.current) cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      el.style.setProperty('--ry', `${px * MAX_DEG}deg`);
      el.style.setProperty('--rx', `${-py * MAX_DEG}deg`);
      el.style.setProperty('--s', '1.012');
    });
  }

  function reset() {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
    el.style.setProperty('--s', '1');
  }

  return (
    <Link
      ref={ref}
      href={`/post/${post.id}`}
      className="fc"
      aria-label={post.title}
      onPointerMove={onMove}
      onPointerLeave={reset}
    >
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
            {/* 실제 랭킹 기반 배지만 노출(없으면 생략) — 가짜 '오늘의 추천' 하드코딩 제거(P1-2) */}
            {badge ? <span className="fc-rank">🏆 {badge.label}</span> : null}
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

import Link from 'next/link';
import type { Post } from '@vibelab/core/types';
import { HERO } from '@/lib/site-content';
import { StoreBadges } from './StoreBadges';
import { HeroShowcase } from './HeroShowcase';
import './hero.css';

/** 히어로 — 배경에 실제 작품이 스크롤되는 쇼케이스 + 정체성 + 2 CTA + 앱 설치. */
export function Hero({ posts = [] }: { posts?: Post[] }) {
  const hasShowcase = posts.length >= 3;
  return (
    <section className={`hero${hasShowcase ? ' hero-showcase-on' : ''}`} aria-labelledby="hero-title">
      {hasShowcase ? <HeroShowcase posts={posts} /> : <div className="hero-glow" aria-hidden />}
      <div className="hero-scrim" aria-hidden />
      {/* 거대 브랜드 워드마크 — 배경 각인(Space Grotesk), 중앙 + 살짝 기울임 */}
      <div className="hero-wordmark-wrap" aria-hidden>
        <span className="hero-wordmark">VibeLab</span>
      </div>
      <div className="hero-inner">
        <p className="hero-eyebrow">{HERO.eyebrow}</p>
        <h1 id="hero-title" className="hero-title">
          {HERO.title[0]}
          <br />
          <span className="hero-accent">{HERO.title[1]}</span>
        </h1>
        <p className="hero-sub">{HERO.sub}</p>
        <div className="hero-cta">
          <Link href="#showcase" className="hero-btn hero-btn-primary">
            작품 둘러보기
          </Link>
          <Link href="/signup" className="hero-btn hero-btn-ghost">
            지금 시작하기
          </Link>
        </div>
        <div className="hero-stores">
          <span className="hero-stores-label">웹에서도, 앱에서도 — VibeLab의 모든 것</span>
          <StoreBadges />
        </div>
      </div>
    </section>
  );
}

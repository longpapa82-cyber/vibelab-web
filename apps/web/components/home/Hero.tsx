import Link from 'next/link';
import type { Post } from '@vibelab/core/types';
import { HERO } from '@/lib/site-content';
import { StoreBadges } from './StoreBadges';
import { HeroShowcase } from './HeroShowcase';
import './hero.css';

/**
 * 히어로 — 에디토리얼 좌측 비대칭. 거대 타이포가 레이아웃을 지배.
 * 배경: 작품 쇼케이스(우측 집중) + 워드마크 각인. 우측 메타에 라이브 지표.
 */
export function Hero({ posts = [], isAuthed = false }: { posts?: Post[]; isAuthed?: boolean }) {
  const hasShowcase = posts.length >= 3;
  const workCount = posts.length;

  return (
    <section
      className={`hero${hasShowcase ? ' hero-showcase-on' : ''}`}
      aria-labelledby="hero-title"
    >
      {hasShowcase ? <HeroShowcase posts={posts} /> : <div className="hero-glow" aria-hidden />}
      <div className="hero-scrim" aria-hidden />
      {/* 거대 브랜드 워드마크 — 우측 하단 각인(비대칭) */}
      <div className="hero-wordmark-wrap" aria-hidden>
        <span className="hero-wordmark">VibeLab</span>
      </div>

      <div className="hero-inner">
        {/* 아이브로우 — 인덱스 + 구분선(에디토리얼) */}
        <p className="hero-eyebrow">
          <span className="hero-eyebrow-rule" aria-hidden />
          VIBELAB · MAKER SHOWCASE
        </p>

        {/* 제목 — 두 줄 크기 차등 + 둘째 줄 들여쓰기(비대칭 리듬) */}
        <h1 id="hero-title" className="hero-title">
          <span className="hero-title-1">{HERO.title[0]}</span>
          <span className="hero-title-2">
            <span className="hero-accent">{HERO.title[1]}</span>
          </span>
        </h1>

        <p className="hero-sub">{HERO.sub}</p>

        <div className="hero-cta">
          <Link href="#showcase" className="hero-btn hero-btn-primary">
            작품 둘러보기
            <span className="hero-btn-arrow" aria-hidden>
              →
            </span>
          </Link>
          {/* 로그인 사용자에겐 가입 대신 '작품 올리기'(소개 페이지의 로그인 분기, P0) */}
          <Link href={isAuthed ? '/submit' : '/signup'} className="hero-btn hero-btn-text">
            {isAuthed ? '작품 올리기' : '지금 시작하기'}
          </Link>
        </div>

        <div className="hero-foot">
          <div className="hero-stores">
            <span className="hero-stores-label">웹에서도, 앱에서도</span>
            <StoreBadges />
          </div>
          {workCount > 0 ? (
            <p className="hero-stat" aria-hidden>
              <span className="hero-stat-num">{workCount}</span>
              <span className="hero-stat-label">
                오늘의
                <br />
                작품
              </span>
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}

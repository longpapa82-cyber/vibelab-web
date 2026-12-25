import Link from 'next/link';
import { FEATURES, HOW_IT_WORKS, SITE, BUSINESS, type FeatureIcon } from '@/lib/site-content';
import { StoreBadges } from './StoreBadges';
import { IconAudience, IconSpark, IconTrophy, IconLayers } from './icons';
import './sections.css';

const ICONS: Record<FeatureIcon, (p: { className?: string }) => React.ReactElement> = {
  audience: IconAudience,
  spark: IconSpark,
  trophy: IconTrophy,
  layers: IconLayers,
};

/** 기능 소개 — 에디토리얼 번호 행(zigzag 비대칭). 대형 인덱스 + 호버 인터랙션. */
export function Features() {
  return (
    <section className="sec sec-features" aria-labelledby="features-title">
      <div className="sec-inner">
        <p className="sec-eyebrow">
          <span className="sec-eyebrow-rule" aria-hidden />
          WHY VIBELAB
        </p>
        <h2 id="features-title" className="sec-title">
          혼자 만들던 작업이, <span className="sec-accent">대화</span>가 됩니다
        </h2>
        <div className="feat-list">
          {FEATURES.map((f, i) => {
            const Icon = ICONS[f.icon];
            return (
              <article key={f.title} className="feat-row" style={{ ['--i' as string]: i }}>
                <span className="feat-index" aria-hidden>
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span className="feat-icon" aria-hidden>
                  <Icon className="feat-icon-svg" />
                </span>
                <div className="feat-text">
                  <h3 className="feat-row-title">{f.title}</h3>
                  <p className="feat-row-body">{f.body}</p>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/** 사용법 3단계. */
export function HowItWorks() {
  return (
    <section className="sec sec-how" aria-labelledby="how-title">
      <div className="sec-inner">
        <p className="sec-eyebrow">
          <span className="sec-eyebrow-rule" aria-hidden />
          HOW IT WORKS
        </p>
        <h2 id="how-title" className="sec-title">
          만들었다면, <span className="sec-accent">보여줄</span> 차례
        </h2>
        <ol className="how-list">
          {HOW_IT_WORKS.map((s, i) => (
            <li key={s.step} className="how-item" style={{ ['--i' as string]: i }}>
              <span className="how-step" aria-hidden>
                {String(i + 1).padStart(2, '0')}
              </span>
              <div className="how-text">
                <h3 className="how-item-title">{s.title}</h3>
                <p className="how-item-body">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** 최종 앱 설치 유도 CTA. */
export function FinalCTA({ isAuthed = false }: { isAuthed?: boolean }) {
  return (
    <section className="sec sec-cta" aria-labelledby="cta-title">
      {/* 거대 브랜드 워드마크 — 배경 각인(히어로와 일관) */}
      <span className="cta-wordmark" aria-hidden>
        VibeLab
      </span>
      <div className="sec-inner cta-inner">
        <p className="cta-eyebrow">
          <span className="cta-eyebrow-rule" aria-hidden />
          {isAuthed ? 'KEEP BUILDING' : 'START NOW'}
        </p>
        {/* 로그인 사용자에겐 가입 설득 대신 '작품 공유' 행동 유도(소개 페이지 로그인 분기, P0) */}
        <h2 id="cta-title" className="cta-title">
          {isAuthed ? (
            <>
              만든 작품을
              <br />
              공유해보세요
            </>
          ) : (
            <>
              웹에서 시작하고,
              <br />
              앱으로 이어가세요
            </>
          )}
        </h2>
        <p className="cta-sub">
          작품 공유·탐색·좋아요·댓글·팔로우 — 웹과 앱 어디서나 그대로 이어집니다.
        </p>
        <div className="cta-actions">
          <Link href={isAuthed ? '/submit' : '/signup'} className="cta-btn">
            {isAuthed ? '작품 올리기' : '웹에서 바로 시작'}
          </Link>
        </div>
        <div className="cta-stores">
          <StoreBadges size="lg" />
        </div>
      </div>
    </section>
  );
}

/** 푸터 — 소개·법적 링크·사업자 정보·앱 배지. */
export function Footer() {
  return (
    <footer className="ft">
      {/* 거대 반투명 브랜드 워드마크 — 각인(에디토리얼 임팩트). */}
      <span className="ft-wordmark" aria-hidden>
        VibeLab
      </span>
      <div className="ft-inner">
        <div>
          <p className="ft-brand">{SITE.nameEn}</p>
          <p className="ft-tagline">{SITE.tagline}</p>
        </div>
        <nav className="ft-links" aria-label="푸터">
          <Link href="/about">소개</Link>
          <Link href="/explore">탐색</Link>
          <Link href="/terms">이용약관</Link>
          <Link href="/privacy">개인정보처리방침</Link>
        </nav>
        <div className="ft-biz">
          <p className="ft-biz-line">
            {BUSINESS.company} · 대표 {BUSINESS.ceo} · 사업자등록번호 {BUSINESS.regNo}
          </p>
          <p className="ft-biz-line">
            문의:{' '}
            <a href={`mailto:${BUSINESS.email}`} className="ft-biz-mail">
              {BUSINESS.email}
            </a>
          </p>
          <p className="ft-copy">© 2026 {BUSINESS.company}. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}

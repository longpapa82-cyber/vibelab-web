import { useRef } from 'react';
import { Section } from '../components/ui/Section';
import { Reveal } from '../components/ui/Reveal';
import { useCountUp } from '../hooks/useCountUp';
import { useSpotlight } from '../hooks/useSpotlight';
import homeData from '../generated/home-data.json';
import './showcase.css';

/**
 * Showcase — "살아있는 피드" 월. 빌드타임 Supabase 실작품을 랭킹순으로 표시.
 * (scripts/fetch-home-data.mjs 가 src/generated/home-data.json 생성)
 * 실작품이 9칸에 모자라면 예시로 보강(isSample). 바이브 코더 훅: 작품 밀도 + 랭킹 도파민.
 * 대표작(최다 좋아요)은 🏆 #1 TODAY 피처드 — 앱 FeaturedCard 문법.
 */

interface Work {
  id?: string;    // 실작품이면 존재 — /post/{id} 링크
  title: string;
  tagline: string;
  maker: string;
  votes: number;
  comments: number;
  tags: string[];
  type: 'web' | 'app';
  cover: string;  // 커버 그라데이션 키(이미지 로딩 전 배경)
  img?: string;   // 예시: Unsplash photo id
  thumb?: string | null; // 실작품: Storage 썸네일 URL(http(s) 검증됨)
  wide?: boolean; // 와이드 카드 — 균일 그리드 리듬 깨기(에디토리얼)
  works?: number;     // E6 메이커 티즈 — 작품 수(예시)
  followers?: number; // E6 메이커 티즈 — 팔로워(예시)
  isSample?: boolean; // 예시 카드(실적 오인 방지 표기용)
}

// 예시 카드의 Unsplash URL 헬퍼
const u = (id: string, w = 800) => `https://images.unsplash.com/photo-${id}?w=${w}&q=80&auto=format&fit=crop`;

// 커버 이미지 URL — 실작품은 Storage 썸네일, 예시는 Unsplash. 둘 다 없으면 빈 문자열(그라데이션 폴백).
function coverSrc(w: Work, wide = 800): string {
  if (w.thumb) return w.thumb;
  if (w.img) return u(w.img, wide);
  return '';
}

const FEATURED = homeData.featured as Work;
const WORKS = homeData.works as Work[];
const HAS_SAMPLE = homeData.hasSample as boolean;

function TypeGlyph({ type }: { type: 'web' | 'app' }) {
  return <span className="sc-type" aria-label={type}>{type === 'web' ? '◳ web' : '▢ app'}</span>;
}

/* E5: 투표수 카운트업 — 뷰포트 진입 시 0→N(랭킹 도파민) */
function VoteCount({ n }: { n: number }) {
  const [ref, value] = useCountUp(n);
  return <span className="sc-vote" ref={ref}>▲ {value}</span>;
}

/* E6: 메이커 미니 프로필 티즈 — 호버 시 글래스 팝오버. 작품·팔로워 수치는 예시에만 표시
   (실작품은 가짜 집계를 붙이지 않음 — 실적 오인 방지). */
function Maker({ w }: { w: Work }) {
  if (!w.works || !w.isSample) return <span className="sc-maker"><span className="sc-avatar" aria-hidden />{w.maker}</span>;
  return (
    <span className="sc-maker sc-maker--hover" tabIndex={0}>
      <span className="sc-avatar" aria-hidden />{w.maker}
      <span className="sc-pop" role="tooltip">
        <span className="sc-pop-top"><span className="sc-pop-avatar" aria-hidden />
          <span className="sc-pop-name">{w.maker}<span className="sc-pop-role">maker</span></span>
        </span>
        <span className="sc-pop-stats">
          <span><b>{w.works}</b> 작품</span>
          <span><b>{w.followers?.toLocaleString()}</b> 팔로워</span>
        </span>
        <span className="sc-pop-note">* 예시</span>
      </span>
    </span>
  );
}

/* 커버 — 실작품이면 /post/{id} 로 링크(바이럴 루프 연계), 썸네일 있으면 이미지·없으면 그라데이션.
   예시는 Unsplash. 피처드는 🏆 배지 + eager 로드. */
function Cover({ w, featured = false }: { w: Work; featured?: boolean }) {
  const src = coverSrc(w, featured ? 1200 : 800);
  const inner = (
    <>
      {src ? (
        <img
          className="sc-cover-img"
          src={src}
          alt={`${w.title} 작품 커버`}
          loading={featured ? 'eager' : 'lazy'}
          fetchPriority={featured ? 'high' : undefined}
        />
      ) : null}
      {featured ? <span className="sc-badge1">🏆 #1 TODAY</span> : null}
      <TypeGlyph type={w.type} />
      <div className="sc-tags">
        {w.tags.slice(0, featured ? w.tags.length : 2).map((t) => (
          <span key={t} className="sc-tag">{t}</span>
        ))}
      </div>
      <span className="sc-go" aria-hidden>보러가기 ↗</span>
    </>
  );
  const cls = `sc-cover sc-cover--${w.cover}`;
  // 실작품(id 존재)은 작품 페이지로 링크. 예시는 비링크(div).
  return w.id ? (
    <a className={cls} href={`/post/${w.id}`} aria-label={`${w.title} 작품 보러가기`}>{inner}</a>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

function MetaRow({ w }: { w: Work }) {
  return (
    <div className="sc-meta">
      <Maker w={w} />
      <span className="sc-stats"><VoteCount n={w.votes} /><span className="sc-cmt">💬 {w.comments}</span></span>
    </div>
  );
}

export function Showcase() {
  // E3: 그리드 위 커서 추적 광원
  const gridRef = useRef<HTMLDivElement>(null);
  useSpotlight(gridRef);

  return (
    <Section id="showcase" eyebrow="SHOWCASE · TODAY'S BEST" title="지금 이런 작품들이 올라와요">
      {/* ⚠️ 컴플라이언스: 실데이터 + 예시 혼합 여부를 정직하게 표기(표시광고법). */}
      {HAS_SAMPLE ? (
        <p className="sc-note">실제 등록된 작품을 랭킹순으로 보여줘요. 아직 자리가 남은 칸은 예시로 채워져 있어요 — 곧 당신의 작품으로 채워집니다.</p>
      ) : (
        <p className="sc-note">실제 메이커들이 올린 오늘의 작품이에요. 다음 차례는 당신 작품일 수도 있어요.</p>
      )}

      <div className="sc-grid" ref={gridRef}>
        {/* 피처드 #1 — 앱 FeaturedCard */}
        <Reveal as="article" className="sc-card sc-card--feat">
          <Cover w={FEATURED} featured />
          <div className="sc-body">
            <h3 className="sc-title">{FEATURED.title}</h3>
            <p className="sc-tagline">{FEATURED.tagline}</p>
            <MetaRow w={FEATURED} />
          </div>
        </Reveal>

        {WORKS.map((w, i) => (
          <Reveal key={w.id ?? w.title} as="article" className={`sc-card${w.wide ? ' sc-card--wide' : ''}`} delay={60 + i * 50}>
            <Cover w={w} />
            <div className="sc-body">
              <h3 className="sc-title">{w.title}</h3>
              <p className="sc-tagline">{w.tagline}</p>
              <MetaRow w={w} />
            </div>
          </Reveal>
        ))}
      </div>

      {/* 커뮤니티 버블 — 앱 온보딩 3번 슬라이드 실제 문구 */}
      <div className="sc-bubbles" aria-hidden>
        <span className="sc-bubble">어떤 스택으로 만드셨어요?</span>
        <span className="sc-bubble sc-bubble--alt">이 UI 레퍼런스로 저장했어요 ✨</span>
      </div>
    </Section>
  );
}

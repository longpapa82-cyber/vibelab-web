import { useRef } from 'react';
import { Section } from '../components/ui/Section';
import { Reveal } from '../components/ui/Reveal';
import { useCountUp } from '../hooks/useCountUp';
import { useSpotlight } from '../hooks/useSpotlight';
import './showcase.css';

/**
 * Showcase — "살아있는 피드" 월. 앱 data.ts 샘플 작품 그대로(제목·태그라인·메이커·투표수).
 * 바이브 코더 훅: 작품 밀도 + 랭킹 도파민("내 작품도 저기에") + 메이커 정체성.
 * 대표작(최다 투표 PixelForge)은 🏆 #1 TODAY 피처드 — 앱 FeaturedCard 문법.
 */

interface Work {
  title: string;
  tagline: string;
  maker: string;
  votes: number;
  comments: number;
  tags: string[];
  type: 'web' | 'app';
  cover: string; // 커버 그라데이션 키(이미지 로딩 전 배경)
  img: string;   // Unsplash photo id — 앱 data.ts와 동일 실사진
  wide?: boolean; // 와이드 카드 — 균일 그리드 리듬 깨기(에디토리얼)
  works?: number;    // E6 메이커 티즈 — 작품 수(예시)
  followers?: number; // E6 메이커 티즈 — 팔로워(예시)
}

// 앱 data.ts의 Unsplash URL 헬퍼 미러 (동일 이미지 = 앱과 동일 비주얼)
const u = (id: string, w = 800) => `https://images.unsplash.com/photo-${id}?w=${w}&q=80&auto=format&fit=crop`;

// 앱 data.ts POSTS 미러(투표수 내림차순 큐레이션, img까지 동일)
const FEATURED: Work = {
  title: 'PixelForge', tagline: '텍스트로 픽셀 아트를 생성하는 캔버스',
  maker: 'dev_bear', votes: 412, comments: 67, tags: ['게임', 'Canvas'], type: 'web', cover: 'a',
  img: '1550745165-9bc0b252726f', works: 7, followers: 1240,
};
const WORKS: Work[] = [
  { title: 'Flowboard', tagline: '칸반 + AI 자동 분류 태스크 보드', maker: 'yuna.codes', votes: 341, comments: 51, tags: ['AI', 'Next'], type: 'web', cover: 'b', img: '1611224923853-80b023f02d71' },
  { title: 'Prism UI', tagline: '복붙하는 그라데이션 컴포넌트 킷', maker: 'leo.design', votes: 298, comments: 45, tags: ['디자인', 'CSS'], type: 'web', cover: 'c', img: '1618005182384-a83a8bd57fbe' },
  { title: 'Lumina', tagline: 'AI 레시피 추천 — 냉장고 재료로 요리 완성', maker: 'jiwon.dev', votes: 284, comments: 42, tags: ['AI', 'React'], type: 'web', cover: 'd', img: '1495195134817-aeb325a55b65', wide: true },
  { title: 'Breathe', tagline: '호흡 애니메이션 명상 타이머', maker: 'minho', votes: 224, comments: 29, tags: ['웰니스'], type: 'app', cover: 'e', img: '1506126613408-eca07ce68773' },
  { title: 'Habitual', tagline: '스트릭 시각화 습관 추적기', maker: 'dana_w', votes: 203, comments: 27, tags: ['생산성'], type: 'app', cover: 'f', img: '1484480974693-6ca0a78fb36b' },
  { title: 'Moodwave', tagline: '감정 기반 음악 큐레이션 플레이어', maker: 'sora_kim', votes: 198, comments: 23, tags: ['음악', 'RN'], type: 'app', cover: 'g', img: '1511379938547-c1f69419868d', wide: true },
  { title: 'Snaplytics', tagline: '한 줄 코드로 붙이는 실시간 분석', maker: 'alex_p', votes: 189, comments: 34, tags: ['데이터', 'JS'], type: 'web', cover: 'h', img: '1551288049-bebda4e38f71' },
  { title: 'Daily', tagline: '3초 만에 기록하는 미니멀 가계부', maker: 'coin_fox', votes: 156, comments: 18, tags: ['생산성'], type: 'app', cover: 'i', img: '1554224155-6726b3ff858f' },
];

function TypeGlyph({ type }: { type: 'web' | 'app' }) {
  return <span className="sc-type" aria-label={type}>{type === 'web' ? '◳ web' : '▢ app'}</span>;
}

/* E5: 투표수 카운트업 — 뷰포트 진입 시 0→N(랭킹 도파민) */
function VoteCount({ n }: { n: number }) {
  const [ref, value] = useCountUp(n);
  return <span className="sc-vote" ref={ref}>▲ {value}</span>;
}

/* E6: 메이커 미니 프로필 티즈 — 호버 시 글래스 팝오버(작품·팔로워는 예시) */
function Maker({ w }: { w: Work }) {
  if (!w.works) return <span className="sc-maker"><span className="sc-avatar" aria-hidden />{w.maker}</span>;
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
      {/* ⚠️ 컴플라이언스: 예시임을 명시 — 실제 이용자·실적으로 오인 금지(표시광고법) */}
      <p className="sc-note">미리 보는 피드 — 작품·메이커·수치는 예시예요. 출시 후 이 자리는 당신의 작품으로 채워져요.</p>

      <div className="sc-grid" ref={gridRef}>
        {/* 피처드 #1 — 앱 FeaturedCard */}
        <Reveal as="article" className="sc-card sc-card--feat">
          <div className={`sc-cover sc-cover--${FEATURED.cover}`}>
            <img className="sc-cover-img" src={u(FEATURED.img, 1200)} alt={`${FEATURED.title} 작품 커버`} loading="eager" fetchPriority="high" />
            <span className="sc-badge1">🏆 #1 TODAY</span>
            <TypeGlyph type={FEATURED.type} />
            <div className="sc-tags">{FEATURED.tags.map((t) => <span key={t} className="sc-tag">{t}</span>)}</div>
            <span className="sc-go" aria-hidden>보러가기 ↗</span>
          </div>
          <div className="sc-body">
            <h3 className="sc-title">{FEATURED.title}</h3>
            <p className="sc-tagline">{FEATURED.tagline}</p>
            <MetaRow w={FEATURED} />
          </div>
        </Reveal>

        {WORKS.map((w, i) => (
          <Reveal key={w.title} as="article" className={`sc-card${w.wide ? ' sc-card--wide' : ''}`} delay={60 + i * 50}>
            <div className={`sc-cover sc-cover--${w.cover}`}>
              <img className="sc-cover-img" src={u(w.img)} alt={`${w.title} 작품 커버`} loading="lazy" />
              <TypeGlyph type={w.type} />
              <div className="sc-tags">{w.tags.slice(0, 2).map((t) => <span key={t} className="sc-tag">{t}</span>)}</div>
              <span className="sc-go" aria-hidden>보러가기 ↗</span>
            </div>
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

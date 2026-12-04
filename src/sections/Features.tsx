import { useEffect, useRef, useState } from 'react';
import { Section } from '../components/ui/Section';
import { Icon, type IconName } from '../components/ui/Icon';
import './features.css';

interface Feat {
  icon: IconName;
  title: string;
  desc: string;
  area: string; // grid-area 이름
  big?: boolean;
}

// 가치 제안 — 바이브코더의 순간들로. 기능 나열이 아니라 "그 기분"을 말한다.
const FEATURES: Feat[] = [
  { icon: 'upload', title: '서랍 속 작품에게 관객을', desc: '혼자 보기 아까운 그 결과물 — 올리는 순간 메이커들의 피드에 떠요. 심사 없음, 대기 없음.', area: 'a', big: true },
  { icon: 'vote', title: '첫 ▲의 짜릿함', desc: '내 작품에 투표가 꽂히는 순간. 댓글로 "어떤 스택으로 만드셨어요?"가 달리기 시작해요.', area: 'b' },
  { icon: 'rank', title: '오늘 밤 1위에 도전', desc: '최신 작품에 가중치를 주는 실시간 랭킹 — 어제의 1위도 오늘은 도전자예요.', area: 'c' },
  { icon: 'profile', title: '쌓이는 메이커 포트폴리오', desc: '작품·받은 투표·팔로워가 당신의 기록이 돼요. 링크 하나로 보여주는 메이커 정체성.', area: 'd' },
];

/**
 * Features — bento 레이아웃. 대표 타일(작품 공유)은 좌측 카피 + 우측 "올리기" 요약을
 * 가로로 배치해 2×2 공간을 채운다. 나머지는 작게. 스크롤 진입 시 스태거.
 */
export function Features() {
  const gridRef = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = gridRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (e) => { if (e[0]?.isIntersecting) { setShown(true); io.disconnect(); } },
      { threshold: 0.2 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <Section id="features" eyebrow="FEATURES" title="혼자 만들던 작업이, 대화가 됩니다">
      <div ref={gridRef} className={`feat-bento${shown ? ' feat-bento--in' : ''}`}>
        {FEATURES.map((f, i) => (
          <article
            key={f.title}
            className={`feat-card feat-card--${f.area}${f.big ? ' feat-card--big' : ''}`}
            style={{ transitionDelay: `${i * 90}ms` }}
          >
            {f.big ? (
              <div className="feat-big-inner">
                <div className="feat-big-copy">
                  <span className="feat-icon" aria-hidden><Icon name={f.icon} size={30} /></span>
                  <h3 className="feat-title">{f.title}</h3>
                  <p className="feat-desc">{f.desc}</p>
                  <ul className="feat-big-points">
                    <li>스크린샷 + 링크 + 한 줄, 1분이면 등록</li>
                    <li>Cursor·Claude·v0·Lovable — 툴 안 가려요</li>
                    <li>web이든 app이든, 완성도보다 "만들었다"가 먼저</li>
                  </ul>
                </div>
                {/* 우측 요약 미리보기 — 글래스 카드 스택(앱 분위기) */}
                <div className="feat-preview" aria-hidden>
                  <div className="feat-preview-card feat-preview-card--1">
                    <span className="feat-preview-rank">01</span>
                    <span className="feat-preview-bar" />
                  </div>
                  <div className="feat-preview-card feat-preview-card--2">
                    <span className="feat-preview-rank">02</span>
                    <span className="feat-preview-bar" />
                  </div>
                  <div className="feat-preview-card feat-preview-card--3">
                    <span className="feat-preview-rank">03</span>
                    <span className="feat-preview-bar" />
                  </div>
                </div>
              </div>
            ) : (
              <>
                <span className="feat-icon" aria-hidden><Icon name={f.icon} size={26} /></span>
                <h3 className="feat-title">{f.title}</h3>
                <p className="feat-desc">{f.desc}</p>
              </>
            )}
          </article>
        ))}
      </div>
    </Section>
  );
}

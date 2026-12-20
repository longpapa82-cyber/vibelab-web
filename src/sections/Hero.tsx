import { useRef } from 'react';
import { StoreCTA } from '../components/ui/StoreCTA';
import { Reveal } from '../components/ui/Reveal';
import { useTilt } from '../hooks/useTilt';
import homeData from '../generated/home-data.json';
import './hero.css';

// 예시 카드의 Unsplash 헬퍼(실작품은 Storage 썸네일 사용)
const u = (id: string, w = 160) => `https://images.unsplash.com/photo-${id}?w=${w}&q=80&auto=format&fit=crop`;

// 디바이스 미리보기 데이터 — Showcase 와 동일한 빌드타임 실작품(home-data.json).
// 랭킹 상위 4개 = featured + works 앞 3개. 썸네일은 실작품 Storage, 예시는 Unsplash.
interface HWork { id?: string; title: string; maker: string; votes: number; type: 'web' | 'app'; img?: string; thumb?: string | null; }
const HF = homeData.featured as HWork;
const HW = homeData.works as HWork[];
const RANK = [HF, ...HW].slice(0, 4);
const UPLOAD_PREVIEW = RANK[0]; // 업로드 "방금 게시됨" 미리보기에 쓸 작품(최상위)
// 커뮤니티 슬라이드에 쓸 메이커 이름(실데이터 우선). 중복 제거 후 앞 3명.
const MAKERS = Array.from(new Set(RANK.map((w) => w.maker)));
const hThumb = (w: HWork, w2 = 160) => w.thumb || (w.img ? u(w.img, w2) : '');

/**
 * Hero — 에디토리얼 좌/우 분할. 좌: 모노 키커 + 거대 헤드라인 + CTA / 우: 실제 앱 화면.
 * 전환 목표(App Store 다운로드)를 위해 스토어 CTA를 히어로 1스크린 내 배치.
 * 디바이스 프레임 안에 실제 앱 온보딩 스크린샷(public/assets/app/onboarding.png)을 삽입 —
 * 손으로 그린 가짜 UI가 아니라 실물이라 "목업 같다"를 회피.
 */
export function Hero() {
  // 3D 틸트 — 마우스 따라 디바이스가 기울어지는 입체감(--rx/--ry → CSS rotate)
  const deviceRef = useRef<HTMLDivElement>(null);
  useTilt(deviceRef, 7);

  return (
    <section id="hero" className="hero">
      <div className="hero-inner">
        <div className="hero-copy">
          <Reveal>
            <span className="hero-eyebrow">VIBELAB · MAKER SHOWCASE</span>
          </Reveal>
          {/* E1 키네틱 타이포 — 어절별 스태거 rise("영화 타이틀" 2026 트렌드) */}
          <h1 className="hero-title" aria-label="AI로 만든 작품을, 세상에 보여주세요">
            <span aria-hidden>
              <span className="kin" style={{ ['--i' as string]: 0 }}>AI로</span>{' '}
              <span className="kin" style={{ ['--i' as string]: 1 }}>만든</span>{' '}
              <span className="kin" style={{ ['--i' as string]: 2 }}>작품을,</span>
              <br />
              <span className="kin hero-accent" style={{ ['--i' as string]: 3 }}>세상에</span>{' '}
              <span className="kin hero-accent" style={{ ['--i' as string]: 4 }}>보여주세요</span>
            </span>
          </h1>
          <Reveal delay={160}>
            <p className="hero-sub">
              밤새 바이브코딩으로 만든 그 작품, 서랍에 넣어두지 마세요.
              올리면 메이커들이 발견하고, 투표하고, 오늘의 랭킹이 움직여요.
            </p>
          </Reveal>
          <Reveal delay={240}>
            <div className="hero-cta">
              <StoreCTA />
            </div>
          </Reveal>
        </div>

        <Reveal delay={200}>
          <div className="hero-visual">
            {/* 디바이스 프레임 + 실제 앱 온보딩 스크린샷 */}
            <div className="hero-device" ref={deviceRef}>
              <div className="hero-device-tilt">
              <div className="hero-device-frame">
                <div className="hero-device-screen" role="img" aria-label="바이브랩 앱 랭킹 화면">
                  {/* 상단 바 — 앱 OnboardingScreen 헤더(브랜드 + 건너뛰기) */}
                  <div className="ph-top">
                    <span className="ph-brand">
                      <span className="ph-brand-mark" aria-hidden />
                      VibeLab
                    </span>
                    <span className="ph-skip">건너뛰기</span>
                  </div>

                  {/* E9 스크롤리텔링 — 중간 영역 3슬라이드 자동 순환(앱 온보딩 동작과 일치) */}
                  <div className="ph-slides">
                    {/* 슬라이드 1 — RANKING */}
                    <div className="ph-slide ph-slide--1">
                      <div className="ph-board">
                        <span className="ph-board-kicker">🏆 TODAY'S BEST</span>
                        {RANK.map((w, i) => (
                          <div className="ph-row" key={w.id ?? w.title}>
                            <span className={`ph-rank${i === 0 ? ' ph-rank--on' : ''}`}>{String(i + 1).padStart(2, '0')}</span>
                            {hThumb(w) ? <img className="ph-thumb" src={hThumb(w)} alt="" loading="eager" /> : <span className="ph-thumb" aria-hidden />}
                            <span className="ph-row-body"><span className="ph-row-title">{w.title}</span><span className="ph-row-maker">{w.maker}</span></span>
                            <span className="ph-row-vote">▲ {w.votes}</span>
                          </div>
                        ))}
                      </div>
                      <div className="ph-copy"><span className="ph-copy-kicker">RANKING</span><span className="ph-copy-title">매일 가장 빛나는<br /><span className="ph-copy-em">작품이 랭킹에</span></span></div>
                    </div>
                    {/* 슬라이드 2 — UPLOAD (게시 미리보기까지 — 빈 공간 없이) */}
                    <div className="ph-slide ph-slide--2">
                      <div className="ph-upload">
                        <div className="ph-upload-drop"><span className="ph-upload-ico">↑</span><span className="ph-upload-t">스크린샷 끌어다 놓기</span></div>
                        <div className="ph-field">작품 제목</div>
                        <div className="ph-field">https://my-project.app</div>
                        <div className="ph-chips"><span className="ph-chip ph-chip--on">AI</span><span className="ph-chip">web</span><span className="ph-chip">+</span></div>
                        {/* 게시 미리보기 — 올리면 이렇게 보여요(실작품) */}
                        <div className="ph-preview">
                          {hThumb(UPLOAD_PREVIEW) ? <img className="ph-thumb" src={hThumb(UPLOAD_PREVIEW)} alt="" loading="lazy" /> : <span className="ph-thumb" aria-hidden />}
                          <span className="ph-preview-body">
                            <span className="ph-preview-title">{UPLOAD_PREVIEW.title}</span>
                            <span className="ph-preview-sub">방금 게시됨 · {UPLOAD_PREVIEW.type}</span>
                          </span>
                          <span className="ph-preview-ok">✓</span>
                        </div>
                      </div>
                      <div className="ph-copy"><span className="ph-copy-kicker">UPLOAD</span><span className="ph-copy-title">1분이면<br /><span className="ph-copy-em">피드에 올라가요</span></span></div>
                    </div>
                    {/* 슬라이드 3 — COMMUNITY (앱 CommunityPreview: 메이커 카드 + 대화) */}
                    <div className="ph-slide ph-slide--3">
                      <div className="ph-chat">
                        {/* 메이커 팔로우 카드 — 실제 메이커 이름(가짜 수치는 제거). 대화는 예시 흐름. */}
                        <div className="ph-maker-card">
                          <span className="ph-avatar-md" aria-hidden />
                          <span className="ph-maker-body">
                            <span className="ph-maker-name">{MAKERS[0]}</span>
                            <span className="ph-maker-sub">maker</span>
                          </span>
                          <span className="ph-follow">팔로우</span>
                        </div>
                        <div className="ph-bubble ph-bubble--in">어떤 스택으로 만드셨어요?</div>
                        <div className="ph-bubble ph-bubble--out">Next + Supabase로 만들었어요 ✨</div>
                        <div className="ph-bubble ph-bubble--in">이 UI 레퍼런스로 저장했어요</div>
                        <div className="ph-vote-row"><span className="ph-avatar-sm" aria-hidden />{MAKERS[1] ?? MAKERS[0]} 님이 투표했어요 <span className="ph-vote-up">▲</span></div>
                        <div className="ph-vote-row"><span className="ph-avatar-sm ph-avatar-sm--2" aria-hidden />{MAKERS[2] ?? MAKERS[0]} 님이 팔로우해요</div>
                      </div>
                      <div className="ph-copy"><span className="ph-copy-kicker">COMMUNITY</span><span className="ph-copy-title">혼자 만들던 게<br /><span className="ph-copy-em">대화가 돼요</span></span></div>
                    </div>
                  </div>

                  {/* 페이지 인디케이터(순환 연동) + CTA */}
                  <div className="ph-dots" aria-hidden>
                    <span className="ph-dot ph-dot--d1" />
                    <span className="ph-dot ph-dot--d2" />
                    <span className="ph-dot ph-dot--d3" />
                  </div>
                  <div className="ph-cta">다음 →</div>
                </div>
              </div>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

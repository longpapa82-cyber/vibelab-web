import { useRef } from 'react';
import { StoreCTA } from '../components/ui/StoreCTA';
import { Reveal } from '../components/ui/Reveal';
import { useTilt } from '../hooks/useTilt';
import './hero.css';

// 앱 data.ts Unsplash 헬퍼 미러 — 리더보드 썸네일도 앱과 동일 실사진
const u = (id: string, w = 160) => `https://images.unsplash.com/photo-${id}?w=${w}&q=80&auto=format&fit=crop`;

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
                        <div className="ph-row"><span className="ph-rank ph-rank--on">01</span><img className="ph-thumb" src={u('1554224155-6726b3ff858f')} alt="" loading="eager" /><span className="ph-row-body"><span className="ph-row-title">Daily</span><span className="ph-row-maker">coin_fox</span></span><span className="ph-row-vote">▲ 156</span></div>
                        <div className="ph-row"><span className="ph-rank">02</span><img className="ph-thumb" src={u('1495195134817-aeb325a55b65')} alt="" loading="eager" /><span className="ph-row-body"><span className="ph-row-title">Lumina</span><span className="ph-row-maker">jiwon.dev</span></span><span className="ph-row-vote">▲ 284</span></div>
                        <div className="ph-row"><span className="ph-rank">03</span><img className="ph-thumb" src={u('1550745165-9bc0b252726f')} alt="" loading="eager" /><span className="ph-row-body"><span className="ph-row-title">PixelForge</span><span className="ph-row-maker">dev_bear</span></span><span className="ph-row-vote">▲ 412</span></div>
                        <div className="ph-row"><span className="ph-rank">04</span><img className="ph-thumb" src={u('1611224923853-80b023f02d71')} alt="" loading="eager" /><span className="ph-row-body"><span className="ph-row-title">Flowboard</span><span className="ph-row-maker">yuna.codes</span></span><span className="ph-row-vote">▲ 341</span></div>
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
                        {/* 게시 미리보기 — 올리면 이렇게 보여요 */}
                        <div className="ph-preview">
                          <img className="ph-thumb" src={u('1554224155-6726b3ff858f')} alt="" loading="lazy" />
                          <span className="ph-preview-body">
                            <span className="ph-preview-title">Daily</span>
                            <span className="ph-preview-sub">방금 게시됨 · web</span>
                          </span>
                          <span className="ph-preview-ok">✓</span>
                        </div>
                      </div>
                      <div className="ph-copy"><span className="ph-copy-kicker">UPLOAD</span><span className="ph-copy-title">1분이면<br /><span className="ph-copy-em">피드에 올라가요</span></span></div>
                    </div>
                    {/* 슬라이드 3 — COMMUNITY (앱 CommunityPreview: 메이커 카드 + 대화) */}
                    <div className="ph-slide ph-slide--3">
                      <div className="ph-chat">
                        {/* 메이커 팔로우 카드 — 앱 makerCard 미러 */}
                        <div className="ph-maker-card">
                          <span className="ph-avatar-md" aria-hidden />
                          <span className="ph-maker-body">
                            <span className="ph-maker-name">dev_bear</span>
                            <span className="ph-maker-sub">maker · 412 likes</span>
                          </span>
                          <span className="ph-follow">팔로우</span>
                        </div>
                        <div className="ph-bubble ph-bubble--in">어떤 스택으로 만드셨어요?</div>
                        <div className="ph-bubble ph-bubble--out">Next + Supabase로 만들었어요 ✨</div>
                        <div className="ph-bubble ph-bubble--in">이 UI 레퍼런스로 저장했어요</div>
                        <div className="ph-vote-row"><span className="ph-avatar-sm" aria-hidden />minho 님이 투표했어요 <span className="ph-vote-up">▲</span></div>
                        <div className="ph-vote-row"><span className="ph-avatar-sm ph-avatar-sm--2" aria-hidden />yuna.codes 님이 팔로우해요</div>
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

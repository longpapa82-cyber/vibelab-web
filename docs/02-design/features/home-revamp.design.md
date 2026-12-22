# Design: home-revamp (웹앱 홈 개편)

> Plan: `../../01-plan/features/home-revamp.plan.md`
> 홈 섹션 구조 · 로그인 분기 · 앱배지 · 폰트 · 반응형.
> 작성일: 2026-12-22

## 0. 폰트 수정 (완료 — "디자인 미반영" 직접 원인)

✅ **적용 완료**: 웹앱에 폰트 로드가 없어 시스템 폰트로 폴백되던 문제 해결.
- `next/font/google`로 Space Grotesk(디스플레이)·Inter(본문)·JetBrains Mono(메타) 로드
- `layout.tsx`에서 html 에 변수 클래스 주입, `tokens.css`의 `--font-*`가 참조
- Next 자동 self-host·preload·swap(CLS 방지) → 앱과 동일 타이포

## 1. 홈 구조 (비로그인/로그인 분기)

```
app.vibelab.link/  (SSR, user 유무로 분기)

[비로그인 — 랜딩 중심]
┌─ NavBar (앱 다운로드 CTA 강조)
├─ Hero: "AI로 만든 작품을, 세상에 보여주세요"
│    + 서브카피 + [작품 둘러보기] [앱 설치] 2 CTA + 앱 목업/그라데이션
├─ StoreBadges: App Store(live) + Google Play(출시 예정)
├─ Features: 3~4 기능 소개(공유·발견·응원·랭킹)
├─ HowItWorks: 3단계(만들기→올리기→공유)
├─ Showcase: 작품 맛보기 그리드(상위 N) + [더 둘러보기 →/explore]
├─ FinalCTA: "지금 앱에서 시작하세요" + 스토어 배지
└─ Footer: 소개·약관·개인정보·앱 배지

[로그인 — 피드 우선]
┌─ NavBar (작품 올리기/내 프로필)
├─ (히어로 축소 or 생략) 간단한 환영 + 작품 올리기 CTA
├─ Feed: 무한스크롤 피드(현행 유지)
└─ Footer
```

> **분기 근거**: `app.vibelab.link` 첫 방문자는 서비스를 모름 → 랜딩 필수. 로그인 유저는 이미 서비스를 아는 재방문자 → 피드 우선(랜딩 반복 노출 불필요). layout 에 이미 `user` 판별 있음(getUser) → page.tsx 조건부 렌더.

## 2. 재활용 포팅 매핑 (기존 홍보웹 → 웹앱)

| 기존(Vite/React18) | 웹앱(Next/React19) | 포팅 방식 |
|-------------------|-------------------|----------|
| `src/sections/Hero.tsx` | `components/home/Hero.tsx` | JSX·import 경로·토큰 정합. useTilt/Reveal 등 의존 제거 or 단순화 |
| `src/sections/Features.tsx` | `components/home/Features.tsx` | 콘텐츠 유지, CSS 토큰 정합 |
| `src/sections/HowItWorks.tsx` | `components/home/HowItWorks.tsx` | 동일 |
| `src/sections/FinalCTA.tsx` | `components/home/FinalCTA.tsx` | StoreCTA 의존 → StoreBadges 재사용 |
| `src/constants/site.shared.mjs` | `lib/site-content.ts` | SITE·STORES 상수 이식(iOS live·Android coming-soon) |

> **원칙**: 통째 복붙 금지. 필요한 콘텐츠·구조만 가져와 Next·토큰에 맞게 재작성(의존성 최소). 애니메이션(Reveal/Tilt)은 CSS 또는 생략(번들·복잡도).

## 3. StoreBadges 컴포넌트 (앱 설치 — FR-02 핵심)

```tsx
// components/home/StoreBadges.tsx
const STORES = {
  ios: { url: 'https://apps.apple.com/app/id6841915325', status: 'live' },
  android: { url: '', status: 'coming-soon' },
}
// App Store: live → 실제 링크 배지. Play: coming-soon → "출시 예정" 비활성 배지.
```
- App Store 공식 배지(SVG/이미지) 또는 토큰 기반 커스텀 버튼("App Store에서 다운로드")
- Play: 흐린 "곧 출시" 배지(클릭 비활성)
- 모바일: 세로 스택, 데스크톱: 가로

## 4. Hero 설계 (FR-01)

```
eyebrow: "바이브코딩 커뮤니티"
title(Space Grotesk, 대형): "AI로 만든 작품을,\n세상에 보여주세요"
sub: "코드 한 줄 몰라도 괜찮아요. 아이디어를 앱·웹으로 만들고, 여기서 공유하고 응원받으세요."
CTA: [작품 둘러보기](→#showcase or /explore) [앱 설치](→스토어, 강조)
visual: 그라데이션 메시 or 앱 스크린샷 목업(그라데이션 토큰 재사용)
```
- 비로그인: 풀 히어로. 로그인: 축소("환영합니다, {nick}" + 작품 올리기).
- 스케일 대비(hero title clamp 대형), 여백 리듬(section 간격), hover 상태(CTA).

## 5. 레이아웃·반응형 정리 (FR-07 — "허전함/답답함" 해소)

- **섹션 리듬**: 각 섹션 `padding-block: var(--space-section)` 으로 숨 쉬는 간격.
- **모바일 gutter**: 카드 그리드가 가장자리에 붙지 않게 `padding-inline: var(--space-gutter)` 유지(현행 1100 maxWidth + gutter 점검).
- **배경 변화**: 섹션마다 bg/surface 교차 or 옅은 그라데이션으로 "구역감"(단조로운 흰 배경 탈피).
- **Showcase 그리드**: 맛보기는 상위 6~9개만, 전체는 /explore 로. (무한스크롤은 로그인 피드에서.)

## 6. SEO (NFR-02)
- 홈 metadata: title "VibeLab — AI로 만든 작품을 공유하는 곳", description(서비스 소개), OG.
- 히어로·기능 텍스트가 SSR 로 색인(서비스 설명이 검색 노출).
- JSON-LD: WebSite + Organization(기존 홍보웹 계승 가능).

## 7. 구현 순서 (Do 체크리스트)
1. [x] 폰트 로드(next/font) — 완료
2. [ ] `lib/site-content.ts`(SITE·STORES·기능/단계 콘텐츠 상수)
3. [ ] `components/home/StoreBadges.tsx` + css
4. [ ] `components/home/Hero.tsx` + css (비로그인/로그인 variant)
5. [ ] `components/home/Features.tsx`·`HowItWorks.tsx`·`FinalCTA.tsx` + css (포팅)
6. [ ] `components/home/Footer.tsx` + css
7. [ ] `app/page.tsx` 개편: user 분기 → 비로그인(랜딩+쇼케이스) / 로그인(피드)
8. [ ] 홈 metadata·JSON-LD
9. [ ] 반응형·여백 점검(375/768/1440), tsc+build, 라이브 스모크(육안)

**병렬**: 2(콘텐츠) 선행 → 3(배지) ∥ 4(히어로) ∥ 5(섹션들) ∥ 6(푸터) → 7(조립).

## 8. 다음
`/pdca do home-revamp` — 순서대로. 폰트는 이미 적용됨. 먼저 콘텐츠 상수 → 섹션 조립.

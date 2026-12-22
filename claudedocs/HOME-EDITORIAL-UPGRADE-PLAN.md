# 홈 디자인 고도화 계획 — 에디토리얼 × 대담한 타이포

> 방향 확정(사용자): **에디토리얼 + 대담한 타이포**. "밋밋하고 효과 없어 재미없다" → 잡지처럼 거대한 타이포·여백의 미·비대칭 레이아웃·의미 있는 모션으로 고급스러움·전문성·재미 부여.

## 진단 — 현재 홈의 문제

| 영역 | 현재 | 문제 |
|------|------|------|
| 히어로 | 중앙 정렬 제목 + 2 CTA + 배경 작품 스크롤 | **센터 정렬 = 안전하지만 밋밋**. 타이포가 작고 평범. 모든 요소가 가운데 쌓임 |
| 타이포 | `text-hero` clamp, 중앙 | **대담함 부족** — 화면을 압도하지 않음. 워드마크는 배경에만 |
| Features | 균일 3열 카드 그리드 | **카드 나열 = 템플릿 느낌**(디자인 규칙 banned 패턴) |
| HowItWorks | 번호 3단계 리스트 | 평면적, 리듬 없음 |
| 모션 | fade-rise, glow pulse만 | **스크롤·호버 반응 거의 없음 = 재미 없음** |
| 색/깊이 | 쿨화이트 평면 | 레이어·대비 약함 |

핵심: **센터 정렬 + 균일 그리드 + 약한 모션** = 안전하지만 기억에 안 남음.

## 디자인 원칙 (에디토리얼 × 대담)

1. **타이포가 레이아웃이다** — 제목이 "콘텐츠를 담는 그릇"이 아니라 **화면을 지배하는 주인공**. viewport 폭까지 확장, 좌측 정렬 각인.
2. **비대칭 · 그리드 파괴** — 센터 정렬 버리고 좌측 기준 비대칭. 요소 간 의도적 오프셋·오버랩.
3. **여백의 미** — 빽빽함 대신 극단적 여백으로 "고급 잡지" 호흡.
4. **의미 있는 모션** — 스크롤에 반응하는 타이포(scale/weight 변화), 호버 인터랙션, 순차 등장. 장식 아닌 **연출**.
5. **에디토리얼 디테일** — 숫자/라벨/구분선·인덱스(01·02)·대문자 아이브로우·세리프 혼용으로 "편집된" 느낌.

## 레퍼런스 트렌드 (2026)
- **Kinetic oversized type**: 제목이 스크롤·호버에 반응해 움직임(weight/scale/stretch)
- **Editorial bold**: "대문자로 말하되 타이포 실력으로 자신감 있게"
- **Broken grid**: 비대칭·오버랩 레이아웃
- **Variable font optical sizing**: Space Grotesk variable 축 활용

---

## Phase별 구현 계획

### Phase A — 히어로 대개조 (가장 큰 임팩트)
**목표**: 센터 정렬 → 좌측 기준 비대칭 에디토리얼. 제목이 화면을 압도.

1. **거대 좌측 정렬 제목**
   - `text-hero` → `clamp(3.5rem, 2rem + 9vw, 11rem)`로 확대, **좌측 정렬**
   - "AI로 만든 작품을" / "세상에 보여주세요" 두 줄을 **다른 크기·들여쓰기**로 에디토리얼 리듬
   - accent 줄에 밑줄 애니메이션 또는 하이라이트 마커
2. **비대칭 배치**
   - 제목은 좌측, 작품 쇼케이스는 우측 비대칭(현 전체 배경 → 우측 집중)
   - 아이브로우에 인덱스/구분선 추가 (`— VIBELAB · MAKER SHOWCASE`)
3. **스크롤 반응 타이포** (kinetic)
   - `animation-timeline: view()` 또는 scroll-driven으로 제목 글자가 스크롤 시 weight/위치 미세 변화
   - 워드마크 배경은 패럴럭스(스크롤 속도 차)
4. **CTA 재디자인**
   - 평범한 2버튼 → 주 CTA는 크게·화살표 모션, 부 CTA는 텍스트 링크+언더라인 애니메이션

**파일**: `Hero.tsx`, `hero.css`, (옵션)`useScrollProgress` 훅

### Phase B — Features 에디토리얼 전환
**목표**: 균일 카드 그리드 → 편집된 리스트/비대칭.

1. **카드 그리드 → 번호가 있는 에디토리얼 행**
   - `01 / 02 / 03 / 04` 대형 인덱스 + 제목 + 설명을 **좌우 교차**(zig-zag) 또는 비대칭 2열
   - 균일 패딩 제거, 행마다 다른 리듬
2. **호버 인터랙션**
   - 행 호버 시 배경 미묘한 색/확대, 아이콘 모션, 라인 드로잉
3. **스크롤 등장**
   - 각 행이 스크롤 진입 시 순차 slide-in(현 fade보다 강하게)

**파일**: `Sections.tsx`(Features), `sections.css`

### Phase C — HowItWorks 타임라인화
**목표**: 평면 3단계 → 수직 타임라인 또는 대형 숫자 에디토리얼.

1. 거대 번호(`clamp(4rem,...)`) + 연결선/진행 인디케이터
2. 스크롤 진행에 따라 단계 하이라이트(scroll-driven)

**파일**: `Sections.tsx`(HowItWorks), `sections.css`

### Phase D — FinalCTA 몰입형
**목표**: 현 워드마크 배경 유지하되 더 강한 그라데이션 메시·모션.

1. 배경 워드마크에 미묘한 패럴럭스/글로우 호흡
2. CTA 버튼 마그네틱 호버(커서 따라 미세 이동) 또는 강한 글로우
3. 그라데이션 메시 레이어 추가

**파일**: `Sections.tsx`(FinalCTA), `sections.css`

### Phase E — 공통 디테일 · 타이포 시스템
1. **타이포 토큰 확장**: eyebrow(대문자+자간), display 크기 단계, 에디토리얼 숫자 스타일
2. **구분선·인덱스·라벨** 컴포넌트화(일관성)
3. **모션 토큰**: ease-editorial, 등장 duration/delay 체계
4. **reduced-motion** 전부 존중(접근성)
5. **성능**: compositor-friendly(transform/opacity)만, scroll-driven CSS 우선(JS 최소)

---

## 구현 순서 (임팩트 우선)
```
A 히어로(최대 임팩트) → B Features → D FinalCTA → C HowItWorks → E 공통 폴리시
```
각 Phase마다: tsc·build 통과 + 반응형(320/768/1024/1440) 확인 + reduced-motion 검증.

## 제약 · 원칙 준수
- **비로그인 랜딩만** 대상(로그인 피드는 별도). 기능/정보 구조 변경 없음 — **시각·모션만 고도화**.
- 디자인 규칙 banned 패턴 회피: 균일 카드 그리드·센터 히어로·플랫 레이아웃 탈피.
- Core Web Vitals 유지(LCP<2.5s, CLS<0.1): 거대 타이포는 폰트 self-host(이미 @fontsource), 이미지 치수 고정.
- 쿨화이트 기반 유지(다크 전환 아님) — 에디토리얼은 밝은 배경에서도 대담함 성립.

## 성공 기준
- [ ] 히어로가 "스크롤 못 넘길" 임팩트(대담한 타이포·비대칭)
- [ ] 스크롤·호버에 반응하는 모션(재미)
- [ ] 균일 그리드 탈피(에디토리얼 리듬)
- [ ] "실제 제품 스크린샷으로 믿길" 고급스러움·전문성
- [ ] 반응형·접근성·성능 유지

## 참고 소스
- [Web design trends 2026: kinetic type, broken grids (Envato)](https://elements.envato.com/learn/web-design-trends)
- [Bold Typography Trend 2026 (dot2shape)](https://dot2shape.com/blog/bold-typography-trend-2026/)
- [Typography Trends 2026 (eminmedia)](https://eminmedia.com/typography-trends-2026/)

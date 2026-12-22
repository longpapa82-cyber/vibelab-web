# 디자인 정교화 · 인터랙션 고도화 계획

> 목표: 에디토리얼 구조 위에 **정교한 카드 인터랙션 · 재미있는 마이크로 효과 · 분위기(atmosphere)**를 더해 "실제 제품으로 믿길" 완성도. 사용자 요청: 카드 호버 효과 + 재미있는 모션.

## 현재 상태 (이미 구현 — 중복 금지)
| 요소 | 있는 것 |
|------|---------|
| 랜딩 히어로 | 거대 타이포·비대칭·kinetic 밑줄·워드마크 각인·검정 CTA·라이브 지표 |
| Features | 번호 zigzag 행·호버(배경 와시·아이콘 scale/rotate·인덱스 accent) |
| HowItWorks | 대형 아웃라인 번호 타임라인 |
| FinalCTA | 다크 글로우·도트 텍스처·대담 타이포 |
| 카드(mt/fc/pc) | **단순 translateY(-3px) 호버만** ← 여기가 정교화 핵심 |
| 모션 | scroll-driven 등장(view timeline), reduced-motion 준수 |

**결론**: 구조는 충분히 대담하다. 부족한 건 **카드 레벨의 촉각적 인터랙션**과 **분위기·미세 피드백**.

## 설계 원칙
1. **촉각성(tactile)**: 카드가 마우스에 "반응"하는 느낌 — 이미지 줌·메타 리빌·미세 틸트
2. **깊이(depth)**: overflow 클립 + translateZ 레이어로 평면 탈피
3. **재미(delight)**: 좋아요·버튼·탭의 작은 보상 모션(과하지 않게)
4. **분위기(atmosphere)**: 그레인·커서 글로우·스크롤 진행으로 "살아있는" 배경
5. **성능·접근성 불변**: transform/opacity만, reduced-motion 전부, CLS 0 유지

---

## Phase 1 — 카드 인터랙션 심화 (최대 임팩트)
작품 카드(MasonryGrid `.mt`, FeaturedCard `.fc`, post-card `.pc`)에 적용.

### 1-A. 이미지 줌 (overflow 클립 내 scale)
- `.mt-thumb { overflow: hidden }`(이미 있음) + `.mt-thumb img { transition: transform }`
- `.mt:hover .mt-thumb img { transform: scale(1.06) }` — 썸네일이 프레임 안에서 부드럽게 확대(그리드 시프트 없음)
- 2026 표준 기법. 성능 안전(compositor).

### 1-B. 메타 리빌 / 그라데이션 틴트
- 호버 시 썸네일 위에 미세 그라데이션 scrim 페이드인 + 작품 유형(APP/WEB) 뱃지 강조
- (옵션) 하단 메타 스트립 slide-up — 단, 현재 카드는 메타가 이미 보이므로 **틴트+뱃지 강조**로 절제

### 1-C. 미세 3D 틸트 (선택·FeaturedCard 한정)
- 대형 Featured 카드만 마우스 추적 틸트(`perspective` + `rotateX/Y`) — JS 소량(pointermove) 또는 CSS `@property --tilt`
- 일반 그리드 카드는 틸트 제외(수십 개라 과하면 산만) → **이미지 줌·틴트로 통일**

### 1-D. 보더/섀도 정교화
- 호버 시 border-color accent 전환 + 섀도 레이어 심화(현 e2 → 다층 섀도)
- active(클릭) 시 미세 scale-down(촉각 피드백, 이미 일부 있음)

**파일**: `masonry.css`, `featured.css`, `post-card.css`, (틸트 시)`FeaturedCard.tsx` + 소형 틸트 훅

## Phase 2 — 마이크로 인터랙션 (재미)
### 2-A. 좋아요 버튼 "펑" 애니메이션
- 좋아요 클릭 시 하트 scale 바운스 + 입자/링 퍼짐(CSS keyframe) — 보상감
- `PostActions` 컴포넌트, 낙관적 업데이트와 연동

### 2-B. 피드 탭 전환 모션
- 세그먼트 탭 활성 pill이 부드럽게 slide(현재 즉시 전환) — layout 애니 또는 공유 배경
- `FeedTabs`

### 2-C. 버튼 magnetic / arrow
- 주요 CTA 버튼: 커서 근처에서 미세 끌림(magnetic) 또는 화살표 모션 강화(일부 있음)
- 절제 — 1~2곳만

### 2-D. 숫자 카운트업
- 라이브 지표(작품 수)·좋아요 수가 뷰 진입 시 0→N 카운트업(선택, 재미)

**파일**: `PostActions.tsx`+css, `feed-tabs.css`, 소형 카운트업 훅

## Phase 3 — 분위기 (atmosphere)
### 3-A. 필름 그레인 / 노이즈 오버레이
- 히어로·CTA에 미세 그레인(SVG noise 또는 도트)로 "인쇄물" 질감 — 현 CTA 도트 확장
### 3-B. 커서 글로우 (데스크톱)
- 히어로 영역에서 커서 따라 은은한 인디고 글로우(radial, pointer-events none) — JS 소량
### 3-C. 스크롤 진행 바
- 페이지 상단 얇은 진행 바(scroll-driven CSS `animation-timeline: scroll()`, JS 0)
### 3-D. 섹션 전환 리빌
- 섹션 진입 시 제목이 마스크 와이프 또는 스태거 등장(현 fade보다 강하게)

**파일**: `globals.css`(진행바·그레인), `hero.css`, 커서 글로우 훅

## Phase 4 — 모션 품질 · 폴리시
- **스태거**: 그리드 카드 등장을 `--i` 기반 지연으로 순차(현 일괄 → 물결)
- **이징 토큰**: ease-editorial(바운스 억제), spring 느낌 일부
- **reduced-motion**: 전 효과 off 경로 재확인(틸트·줌·글로우·카운트업·진행바 전부)
- **성능 측정**: 카드 수십 개 호버 시 60fps 유지(will-change 신중), Lighthouse 재확인
- **모바일**: 호버 없는 터치 환경 — tap 피드백으로 대체, 틸트/글로우 비활성

---

## 구현 순서 (임팩트·안전 우선)
```
Phase 1(카드 줌·틴트·틸트) → Phase 2(좋아요·탭·magnetic) → Phase 3(그레인·커서·진행바) → Phase 4(스태거·폴리시·성능)
```
각 Phase: tsc·build 통과 + reduced-motion·모바일·CLS 확인 + vibelab.link 배포.

## 제약
- **기능·정보구조 불변** — 시각·모션만.
- JS는 최소(가능한 CSS scroll-driven·@property). 틸트·커서글로우·카운트업만 소량 JS 훅.
- CLS 0 유지(줌은 overflow 클립 내부라 레이아웃 불변).
- 쿨화이트·에디토리얼 톤 유지, 과한 모션 금지(1 화면당 메인 효과 1~2개).
- 전 효과 `prefers-reduced-motion` 대체 경로 필수.

## 성공 기준
- [ ] 카드에 마우스 올리면 "살아있는" 촉각 반응(줌·틴트·깊이)
- [ ] 좋아요·탭 등 재미있는 미세 보상 피드백
- [ ] 배경에 은은한 분위기(그레인·글로우·진행)
- [ ] 60fps·CLS 0·reduced-motion·모바일 전부 OK
- [ ] "밋밋"이 아니라 "정교하고 재미있다" 체감

## 참고 소스
- [CSS 3D Tilt Card Hover (codefronts)](https://codefronts.com/motion/css-hover-effects/css-3d-tilt-card-hover-effect/)
- [CSS Image Hover Zoom Card (codefronts)](https://codefronts.com/motion/css-image-hover-effects/css-image-hover-zoom-in-card/)
- [11 Microinteractions That Make Templates Feel Premium (canvastemplate)](https://canvastemplate.com/blog/11-microinteractions-make-html-templates-feel-premium)
- [9 CSS Card Hover Effects (godrich)](https://godrichstory.com/en/posts/css-card-hover-effects/)

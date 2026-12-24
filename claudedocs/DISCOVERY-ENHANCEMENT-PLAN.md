# vibeLab 발견·인기작 고도화 계획서

> **문제 정의**: 앱·웹 모두 작품이 "보이기만" 하고, 무엇이 주간/월간 인기작인지·사람들의 관심을 끄는지 전달하는 **발견(discovery) 레이어가 약하다.**
> **작성**: 2026-12-24 · 근거: Product Hunt / Dribbble·Behance / Reddit·HN / itch.io·Devpost·Uneed·Peerlist·Awwwards 4개 영역 병렬 리서치 + vibeLab 현황 코드 분석.

---

## 0. 핵심 진단 (4개 리서치가 수렴한 결론)

**vibeLab의 랭킹 "수학"은 이미 좋다. 문제는 수식이 아니라 유통·의식·보상·cold-start 처리다.**

- 현재 공식 `score = (likes + comments×2) / (age_hours+2)^1.5`는 **Hacker News gravity-decay + 댓글 2× 가중** = Product Hunt points 모델에 구조적으로 근접. 재설계 불필요.
- 그러나 4개 플랫폼이 **독립적으로 같은 4가지 결론**에 수렴(= 신뢰도 높은 신호):

| # | 수렴한 결론 | 출처 |
|---|---|---|
| 1 | **cold-start가 진짜 적**: 사용자 적어 대부분 한 자릿수 좋아요 → gravity 공식이 "사실상 최신순"으로 붕괴, 친구 1표가 순위 좌우 | Reddit/HN, itch.io |
| 2 | **작은 플랫폼은 트래픽이 아니라 "핫함을 제조"**: recency churn + 반복 시간제한 이벤트 + 상호성 루프 + 쫓고싶은 뱃지 | itch.io, Uneed, Peerlist |
| 3 | **Popular(알고리즘) + Featured(사람 큐레이션) 2단 구조** — 작은 커뮤니티에선 큐레이션이 오히려 강점(저볼륨이라 손수 가능, 품질 바 설정, un-gameable) | Behance, itch.io, Uneed |
| 4 | **snowball 방어 필수**: 소수 메이커 독점(star system) 막는 신규 부스트 + per-maker 노출 상한 | Dribbble(실패 사례) |

---

## 1. vibeLab 현황 (코드 확인 완료)

**이미 있는 것** (재사용 자산):
- ✅ 랭킹 엔진: `rankings` 테이블, `compute_rankings()` Edge 배치, gravity=1.5, 기간 daily/weekly/all
- ✅ 랭킹 조회: `rankings(period)` — rank순 100개, active 필터
- ✅ 앱 피드 탭: `Explore / Feed(팔로잉) / Ranking / Latest`
- ✅ 웹 /explore: `최신 / 오늘 / 이번주 / 전체` 탭
- ✅ 랭킹 진입 알림: `rank_notify`(Top 10 진입 시 알림)
- ✅ 태그, 검색, 팔로우, 저장(saves 테이블 존재)

**약한 것 (갭)**:
| 갭 | 현재 | 리서치 근거 |
|---|---|---|
| **G1. 홈이 "인기"를 전면에 안 보여줌** | 웹 홈=최신 피드, 랭킹은 /explore 한 탭에 "묻힘" | PH: "홈 자체가 랭킹"이 핵심 가치 |
| **G2. cold-start 미처리** | 선형 likes, 한 자릿수면 최신순 붕괴 | Reddit/HN: Wilson/Bayesian 필수 |
| **G3. 급상승(momentum) 피드 없음** | daily=절대 인기만, "지금 뜨는 중"이 없음 | Reddit Rising: 신규 메이커 유일한 노출 기회 |
| **G4. 메이커 보상(뱃지) 없음** | 랭킹 알림만, 자랑할 "1위" 트로피 없음 | PH/Awwwards/Uneed: 뱃지가 참여 동력 |
| **G5. 반복 이벤트 없음** | 상시 피드만, 주간 리듬 없음 | 全플랫폼: 시간제한 이벤트=최강 루프 |
| **G6. 소셜 증명 노출 약함** | 카드에 점수·순위·"급상승" 라벨 부족 | PH: 숫자가 곧 소셜 증명 |
| **G7. 큐레이션 레이어 없음** | 순수 알고리즘만 | Behance: 저볼륨엔 사람 큐레이션이 강점 |
| **G8. 이메일 다이제스트 없음** | 푸시 알림만 | PH 뉴스레터: 2차 발견 파동 |
| **G9. snowball 미방어** | 신규 부스트·per-maker 상한 없음 | Dribbble: 소수 독점 위험 |

---

## 2. 고도화 계획 (우선순위별)

### 🔴 P0 — Cold-start 수정 + 인기 전면화 (엔진이 "작동"하게)
> 이것 없이는 다른 모든 게 "최신순 위에 라벨만 붙이는" 꼴. 랭킹이 실제로 의미를 갖게 하는 전제.

**P0-1. 랭킹 점수를 저볼륨에 맞게 보정** (`compute_rankings()` 수정)
- **Bayesian shrinkage** 도입: `score`의 like 항을 `log` 또는 소표본 수축 적용.
  - 간단안: like 항을 `ln(1 + likes + 2×comments)`로 (선형→로그, Reddit hot 방식). 친구 1표의 폭발력 완화.
  - 정밀안: Bayesian `W = (v/(v+m))·R + (m/(v+m))·C`, m≈3~10(저볼륨용), C=전체 평균 like율.
- **`+2` age offset은 유지** (이미 올바른 cold-start 가드).
- 난이도: 낮음(SQL 함수 1개 수정) · 효과: 높음(랭킹이 "최신순"으로 붕괴하는 근본 원인 제거)
- 근거: Reddit `_sorts.pyx` confidence, itch.io Top Rated("1개 5점 < 500개 4.8점"), IMDB weighted rating

**P0-2. 홈에 "지금 뜨는 작품" 전면화** (웹 `page.tsx` / 앱 홈)
- 웹 홈 최상단에 **"오늘의 인기" 가로 스트립**(daily rankings top 5~8) 추가 → 그 아래 최신 피드.
- 앱도 Ranking을 기본 또는 Explore 상단에 노출.
- 카드에 **순위 번호 + 좋아요/댓글 수** 표시(소셜 증명).
- 난이도: 낮음(기존 `rankings()` 재사용) · 효과: 높음(G1·G6 직접 해소, "그냥 보이기만" 체감 해소)
- 근거: PH "홈=랭킹", Dribbble "Popular 기본", "숫자가 소셜 증명"

---

### 🟡 P1 — 급상승 피드 + 메이커 보상 (루프를 돌게)
> P0로 랭킹이 정직해지면, 신규 메이커 노출과 자랑거리를 추가해 참여 루프를 만든다.

**P1-1. "급상승(Rising/Fresh)" 피드 추가**
- 최근 6~24h 내 **velocity**(단위시간당 좋아요 획득률) 상위. 절대 수치 낮아도 "지금 뜨는 중" 노출.
- **최소 좋아요 바닥**(≥3) 필수 — 안 그러면 친구 1표가 "급상승" 정의(cold-start 역함정).
- daily rankings 재활용 가능: 최근 생성 + 짧은 window 점수로 별도 period 추가.
- 난이도: 중(새 period 또는 쿼리) · 효과: 높음(G3, 신규 메이커의 유일한 노출 경로 — 작은 커뮤니티 핵심 루프)
- 근거: Reddit Rising, HN Show HN, itch.io "New & Popular"

**P1-2. 메이커 뱃지 시스템**
- **"오늘의 작품 / 이번 주 작품"(Build of the Day/Week)** 뱃지 — 기존 daily/weekly 1위에게 자동 부여.
- 뱃지를 **작품 카드 + 메이커 프로필에 영구 표시**(날짜 박힌 희소 트로피).
- 랭킹 진입 알림(이미 있음)을 뱃지 획득 알림으로 확장.
- 난이도: 중(뱃지 테이블·표시·알림) · 효과: 높음(G4, 메이커 참여·자부심 동력)
- 근거: PH "#1 Product of the Day" 뱃지, Awwwards 티어 래더, Uneed 포디움

**P1-3. snowball 방어** (P1-1·P1-2와 함께 설계)
- **신규 작품 부스트**: 생성 N시간 내 점수 소폭 가산(공정한 첫 노출 window).
- **per-maker 상한**: 한 피드에 같은 메이커 작품 최대 1~2개(다양성 throttle).
- 난이도: 중(배치에 규칙 추가) · 효과: 중~높음(G9, 소수 독점 방지 — Dribbble 실패 선제 차단)
- 근거: Dribbble star system 비판, Behance "주 1회/멤버" 규칙

---

### 🟢 P2 — 큐레이션 + 이벤트 + 배포 (리듬과 확장)
> 루프가 돌기 시작하면, 사람 큐레이션·반복 이벤트·이메일로 리듬과 재방문을 만든다.

**P2-1. 주간 반복 이벤트 — "이번 주 빌드 챌린지" 또는 "Build of the Week"**
- Peerlist 주간 코호트 / itch.io 잼 모델: 주간 리듬, 결과 페이지가 영구 발견 목적지.
- (선택) 테마 챌린지("이번 주 테마: AI 챗봇") → 블랭크 페이지 장벽↓, 비교군 클러스터링.
- 난이도: 중~높음(이벤트 스키마·결과 페이지) · 효과: 높음(G5, 全플랫폼이 최강 루프로 지목)
- 근거: itch.io 잼, Peerlist 코호트, Reforge 월간 챌린지

**P2-2. 경량 사람 큐레이션 — "vibeLab Picks"**
- 주 1회 관리자가 손수 3~5개 선정 → 홈 "에디터 픽" 행 + 뱃지.
- 알고리즘 top-N + 에디터 hand-pick 하이브리드(Uneed 방식).
- **Behance 함정 회피**: 1회 심사 고정 금지 — 저볼륨이니 재제출·업데이트 허용.
- 난이도: 낮음(선정 UI + 플래그 컬럼) · 효과: 중~높음(G7, 품질 바·커뮤니티 정체성, un-gameable)
- 근거: Behance 큐레이션(<1%), itch.io Featured, Uneed 하이브리드

**P2-3. 주간 이메일/푸시 다이제스트 — "This week on vibeLab"**
- 주간 top 3 + 에디터 픽 2개 → 이메일/푸시. 2차 발견 파동 + 재방문.
- 기존 성장 P0 계측(GA4·funnel)과 연결(이탈 사용자 재engagement 측정).
- 난이도: 중(이메일 발송 인프라) · 효과: 중(G8, 저비용 배포 루프)
- 근거: PH 뉴스레터(top 5), Uneed 뉴스레터

**P2-4. 저장(save) 신호 강화 + "AI 도구별" 필터**
- 저장을 좋아요보다 **높게 가중**(희소·고의도 신호). saves 테이블 이미 존재.
- **"어떤 AI 도구로 만들었나" 태그·필터**(Cursor/v0/Claude/Lovable 등) — vibe-coding 특화 발견축.
- 난이도: 낮음(가중치·필터) · 효과: 중(G6, Dribbble "saves>likes>views", Behance "Top Tools")
- 근거: Dribbble 저장 신호, Behance Top Tools 필터

---

## 3. 실행 순서 권장

```
P0-1 (점수 보정) → P0-2 (홈 전면화)   ← 먼저. 랭킹이 "작동"하고 "보이게"
   ↓
P1-1 (급상승) + P1-2 (뱃지) + P1-3 (snowball 방어)   ← 루프. 함께 설계(서로 맞물림)
   ↓
P2-1 (주간 이벤트) → P2-2 (큐레이션) → P2-3 (이메일) → P2-4 (저장·도구필터)   ← 리듬·확장
```

**가장 싸고 효과 큰 3개 (여기부터 시작 권장)**:
1. **P0-1** 점수 로그/Bayesian 보정 (SQL 1함수, cold-start 근본 해결)
2. **P0-2** 홈 "지금 뜨는 작품" 스트립 (기존 rankings 재사용, 체감 즉시)
3. **P1-2** Build of Day/Week 뱃지 (메이커 참여 동력)

---

## 4. 측정 (성장 P0 계측과 연결)

고도화 효과는 반드시 지표로 검증([[vibelab-growth-master-plan]] GA4·funnel):
- 발견 피드 클릭률(explore/ranking 탭 진입·작품 클릭)
- 신규 메이커의 첫 작품이 받는 평균 노출·좋아요(snowball 방어 효과)
- 뱃지 획득 후 메이커 재방문·재게시율
- 주간 이벤트 참여 수, 이메일 다이제스트 오픈·클릭률

---

## 부록: 리서치 출처 (대표)
- **Product Hunt**: points≠upvotes·time-weighted(첫 2h)·badge·newsletter·Golden Kitty — help.producthunt.com, hunted.space
- **Reddit/HN**: HN `(P-1)^0.8/(T+2)^1.8`·Reddit hot `log10+time`·Wilson confidence·Rising velocity — reddit-archive `_sorts.pyx`, righto.com
- **itch.io/Devpost/Uneed/Peerlist**: 역사+recency 블렌드·Karma 상호성·게임잼·주간코호트·rolling window·뱃지 — itch.io blog, uneed.best, favors.dev
- **Dribbble/Behance**: Popular(velocity 4~6h)·Featured(사람 <1%)·saves>likes>views·snowball 위험·다양성 throttle — behance.net/blog, scrappa.co

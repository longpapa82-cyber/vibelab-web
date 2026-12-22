# vibeLab Web 성능 최적화 상세 계획

작성: 2026-12-22. 대상: vibelab.link (Next.js, Vercel 배포, Supabase).
진단 근거: 3개 병렬 진단(목록 페이지·쓰기 액션·번들) + 라이브 인프라 측정.

---

## 요약 — 가장 큰 병목 2가지

사용자 체감 "전반적으로 느림"의 뿌리는 **곱셈 관계**인 두 축이다.

1. **[인프라·최대] Vercel 함수가 미국(iad1)에서 실행** — 사용자·Supabase는 한국(ICN)인데
   함수만 미국. 모든 DB 왕복(getUser·쿼리)이 태평양을 건너 **왕복당 150~250ms** 추가.
   라이브 측정: `x-vercel-id: icn1::iad1::...`, 상세 페이지 **TTFB 1.2~1.5초**.
2. **[코드] 왕복 횟수 과다** — getUser 원격 왕복이 페이지당 3~6회, 쓰기 액션마다 2회 중복 +
   불필요한 revalidatePath로 홈 전체 재생성 대기.

→ **함수를 서울로 옮기면 왕복당 지연↓, getUser 중복 제거하면 왕복 횟수↓. 둘이 곱해져 극적 개선.**

측정값(한국에서 라이브):
- Vercel 엣지 수신(icn1): DNS+연결 ~0.1s (빠름)
- 함수 실행(iad1, 미국): TTFB 1.2~1.5s (대부분 왕복 지연)
- Supabase REST(ICN, 서울): TTFB ~0.04s (가까움 — 함수만 멀어서 문제)

---

## Phase 0 — 인프라 (가장 큰 효과, 코드 변경 최소) 🔴

### 0-1. Vercel 함수 리전을 서울(icn1)로 이동 ★최우선
- **현재**: 함수가 `iad1`(미국 버지니아)에서 실행 → 한국↔미국 왕복이 모든 요청에 붙음.
- **조치**: `apps/web/vercel.json` 또는 각 라우트에 `preferredRegion` 지정.
  ```jsonc
  // vercel.json (또는 next.config / route segment config)
  { "regions": ["icn1"] }   // 서울
  ```
  또는 라우트 세그먼트: `export const preferredRegion = 'icn1';`
- **주의**: Vercel 플랜에 따라 단일 리전 고정 가능 여부 확인 필요(Hobby는 제한 있을 수 있음).
  Pro 이상이면 `icn1` 지정 가능. 불가 시 `hnd1`(도쿄)도 한국에서 가깝다.
- **기대효과**: 함수↔Supabase(둘 다 서울) 왕복이 국내로 → **왕복당 150~250ms → 10~30ms**.
  getUser 6회면 이것만으로 **~1초 단축** 가능. **단일 최대 효과.**
- **위험**: 낮음(설정 변경). 배포 후 `x-vercel-id`가 `icn1::icn1::`로 바뀌는지 검증.

### 0-2. Supabase 리전 확인
- 라이브 헤더상 Supabase는 이미 **ICN(서울)**로 보임(`cf-ray: ...-ICN`). 추가 조치 불필요.
  단, Supabase 대시보드에서 프로젝트 리전이 `ap-northeast-2`(서울)인지 확정.

---

## Phase 1 — 쓰기 액션 (등록/수정/삭제 체감) 🔴

진단: `claudedocs` 쓰기액션 진단. 느린 순서 = deletePost > createPost > updatePost > addComment.

### 1-1. 불필요한 revalidatePath 제거/축소
각 액션이 `revalidatePath('/')`로 **홈 전체를 동기 재생성**하고 그게 끝나야 응답. 낙관적 UI가
이미 있으면 불필요.
| 액션 | 현재 | 조치 |
|---|---|---|
| `deletePostAction` | `revalidatePath('/')` + `/post/{id}` | `/post/{id}` 제거(404로 충분), `/`는 유지 검토 |
| `addCommentAction` | `revalidatePath('/post/{id}')` | **제거** — CommentsSection이 이미 낙관적 반영 |
| `deleteCommentAction` | `revalidatePath('/post/{id}')` | **제거** — 낙관적 삭제 구현됨 |
| `updatePostAction` | `/` + `/post/{id}` | `/` 제거, `/post/{id}`만 |
- 파일: `apps/web/app/(write)/actions.ts`
- **기대효과**: 삭제/댓글 액션 응답에서 홈 재생성 대기(50~500ms) 제거.
- **위험**: 낮음. 단 홈 피드 신선도는 ISR revalidate=60으로 커버됨(최대 60초 지연 허용).

### 1-2. 쓰기 액션의 getUser 중복 제거
모든 쓰기가 `requireAuth()`(getUser 1회) → core 함수 내부 `db.auth.getUser()`(또 1회) = 2회.
- **조치**: core 함수(createPost/updatePost/addComment/toggleLike/toggleSave/toggleCommentLike/
  toggleFollow)에 **선택적 `userId` 파라미터** 추가, 액션에서 이미 얻은 `user.id` 전달.
  (이미 votedSet/savedSet/likedCommentSet에 적용한 패턴 재사용 — [[기존 커밋]])
- 파일: `packages/core/src/postService.ts`, `followService.ts` + 호출부 `actions.ts`.
- **기대효과**: Phase 0 적용 후엔 왕복당 지연이 작아 효과 축소되지만, 리전 이동 전엔 큼.

### 1-3. 낙관적 UI 없는 액션에 추가
- `createPostAction`/`updatePostAction`/`addCommentAction`은 서버 응답 대기 → 반응 없어 보임.
- addComment는 서버가 댓글 객체 반환 → 이미 onAdded로 즉시 반영(OK). create/update는
  페이지 이동이라 전환 중 로딩 인디케이터 명확화로 체감 개선.

---

## Phase 2 — 조회 페이지 (목록 로딩) 🟠

진단: 목록 페이지 진단. 느린 순서 = /activity > /saved > /u/[id] > 팔로잉피드.

### 2-1. 목록 service 함수 getUser 중복 제거 (쓰기와 동일 패턴)
| 페이지 | 현재 왕복 | 원인 | 조치 |
|---|---|---|---|
| `/activity` | 4~5회 | page getUser + listNotifications 내부 getUser + CSR markAllRead getUser | `listNotifications(db, userId)`·`markAllRead(db, userId)` 파라미터화 |
| `/saved` | 3회 | page getUser + listSaved 내부 getUser | `listSaved(db, userId)` 파라미터화 |
| 팔로잉 피드 | 3~4회 | listFollowing 내부 getUser + 직렬 쿼리 | `listFollowing(db, userId)` |
- 파일: `packages/core/src/notificationService.ts`, `postService.ts`.

### 2-2. 직렬 await → 병렬(Promise.all)
- `/u/[id]`: `getProfileById` → `isFollowing` 직렬 → `Promise.all([...])`로 병렬.
- `getProfileById` 내부: posts 조회 → profiles 조회 직렬 → `Promise.all`.
- 파일: `apps/web/app/u/[id]/page.tsx`, `packages/core/src/profileService.ts`.
- **기대효과**: 프로필 페이지 왕복 4회 → 2~3회(병렬 겹침).

### 2-3. markAllRead를 CSR→SSR로
- `/activity`가 렌더 후 클라에서 `markAllReadAction()` 추가 호출(getUser 또 1회).
- SSR 데이터 로드 시 함께 처리하거나 defer.

---

## Phase 3 — 프론트 전달 (이미지·번들·폰트) 🟠

진단: 번들 진단. 최대 병목 = 이미지 미최적화.

### 3-1. 이미지 최적화 ★프론트 최우선
- **현재**: raw `<img>`로 Supabase 원본 직접 로드(resize 파라미터 없음), 페이지당 1~5MB.
  일부는 width/height 없어 CLS 유발.
- **조치**:
  1. `next/image` 도입 또는 Supabase storage transform(`?width=&quality=`) 파라미터 추가.
     Supabase는 이미지 변환 지원 → URL에 `?width=800&quality=75` 같은 리사이즈.
  2. 모든 이미지에 명시적 width/height(CLS 방지). FeaturedCard/MasonryGrid/HeroShowcase.
  3. 히어로만 `eager`+`fetchpriority=high`, 나머지 `loading=lazy`.
- 파일: `components/PostCard.tsx`, `FeaturedCard.tsx`, `MasonryGrid.tsx`, `home/HeroShowcase.tsx`,
  `app/post/[id]/page.tsx:99`.
- **기대효과**: 페이지 전송량 수 MB↓ → 모바일 체감 대폭 개선. CLS↓.

### 3-2. 폰트 서브셋 (564KB → 한국 필요분만)
- **현재**: Inter/Space Grotesk/JetBrains Mono가 Cyrillic/Greek/Vietnamese 등 전 unicode-range
  로드(49개 woff2, 564KB). 한국 사이트엔 Latin+한글만 필요.
- **조치**: next/font의 `subsets: ['latin']`로 제한, 또는 필요한 weight만. 폰트 패밀리 3개 →
  꼭 필요한 것만. font-display:swap은 이미 적용됨(OK).
- **기대효과**: 폰트 전송량 절반 이하.

### 3-3. 번들 (후순위, 효과 중간)
- Supabase 번들 173KB는 필수라 제거 불가하나, **상세 페이지 auth 번들 197KB**는 댓글용.
  비로그인 열람 시 auth 클라이언트를 dynamic import로 지연 로드 검토.
- CSS 중복 12KB는 효과 작음(후순위).

---

## 실행 우선순위 (효과÷위험)

| 순위 | 항목 | 효과 | 위험 | 비고 |
|---|---|---|---|---|
| 1 | **0-1 Vercel 리전 서울 이동** | ★★★ | 낮음 | 설정 한 줄, 플랜 확인 필요 |
| 2 | **1-1 불필요 revalidatePath 제거** | ★★ | 낮음 | 낙관적 UI 이미 있음 |
| 3 | **3-1 이미지 최적화** | ★★★ | 중간 | 전송량 최대 절감, 작업량 있음 |
| 4 | **1-2/2-1 getUser 중복 제거** | ★★ | 낮음 | 리전 이동 후엔 효과↓ |
| 5 | **2-2 직렬→병렬** | ★ | 낮음 | 프로필 페이지 |
| 6 | **3-2 폰트 서브셋** | ★ | 낮음 | |
| 7 | 3-3 번들 지연로드 | ★ | 중간 | 후순위 |

**권장 1차 작업**: 0-1(리전) + 1-1(revalidate) + 3-1(이미지). 이 셋이 체감의 80%.
0-1은 측정으로 재검증(배포 후 `x-vercel-id` 확인 + TTFB 재측정).

---

## 검증 방법
- **TTFB**: `curl -w "%{time_starttransfer}"` 로 배포 전후 비교(목표 <0.5s).
- **리전**: `curl -D - ... | grep x-vercel-id` → `icn1::icn1::` 확인.
- **이미지**: 네트워크 탭 전송량 또는 Lighthouse.
- **왕복 수**: 각 액션/페이지 코드에서 getUser 호출 수 grep으로 확인.

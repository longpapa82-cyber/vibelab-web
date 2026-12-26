# (A) 작품 등록 링크 iOS/Android 분리 — 설계서

> 작성 2026-12-26. 사용자 요구: "작품 등록 시 앱 작품은 iOS/Android 링크가 각각 있을 수 있어야 한다."
> 전수 조사(DB·웹·앱 12개 파일) 기반. **(B) vibeLab 설치 유도 배너와는 별개 작업.**

---

## 1. 결정된 설계

### 데이터 모델 — 3칸 구조 (post_type 연동)
```
posts 테이블:
  link_url      text  (기존 유지 — 웹/데모 링크)
  ios_link      text  (신규 — App Store 링크, nullable)
  android_link  text  (신규 — Play Store 링크, nullable)
  post_type     'web' | 'app'  (기존)
```

### 필수 정책 (post_type 연동)
| post_type | 필수 | 선택 |
|-----------|------|------|
| **web** | `link_url`(웹) | ios_link·android_link 무시(비움) |
| **app** | iOS·Android **중 최소 1개** | 나머지 하나 + link_url(웹/홈페이지) 선택 |

- web 작품: 지금과 동일(웹 링크 1개 필수).
- app 작품: iOS만 만든 메이커, Android만 만든 메이커, 둘 다 만든 메이커 전부 수용. 단 **링크 0개인 app 작품은 금지**(스토어 어디로도 못 보냄).

### 작품 상세 — 받는 사람 플랫폼별 표시
```
web 작품:  "작품 보러가기 ↗" (link_url) — 지금과 동일
app 작품:
  iOS 방문자    → "App Store에서 받기"(ios_link, 없으면 android/web 폴백)
  Android 방문자 → "Play에서 받기"(android_link, 없으면 ios/web 폴백)
  데스크톱      → 있는 링크 전부 노출(App Store·Play·웹)
```
- (B)에서 만든 `lib/device.ts`의 `detectPlatform()` 재사용.

---

## 2. 마이그레이션 안전성 (🔴 중요)

- 기존 작품 8개는 전부 `link_url`에 값 있음(web·app 혼재). **link_url 컬럼 유지·데이터 보존** — 삭제/이름변경 안 함.
- 신규 `ios_link`·`android_link`는 **nullable**로 추가(기존 행에 영향 0).
- 기존 CHECK 제약(`posts_link_scheme`: link_url ~ '^https?://')은 유지. 신규 컬럼엔 **동일 스킴 제약을 nullable-safe하게**(값 있을 때만 http(s)) 추가: `ios_link IS NULL OR ios_link ~* '^https?://'`.
- ⚠️ [[check-constraint-on-update-landmine]]: 나중 추가 CHECK + 기존 위반행 = UPDATE 시 23514. 신규 컬럼은 기존 행이 전부 NULL이라 위반 없음(안전). link_url 제약은 안 건드림.
- app 타입 "최소 1개" 필수는 **앱/웹 폼(클라)에서 검증** + **서버 서비스단 검증**. DB CHECK로 "app이면 ios/android 중 하나 NOT NULL"까지 강제할지는 선택(기존 app 행이 link_url만 있고 ios/android 둘 다 NULL이라, DB 제약 걸면 기존 행 위반 → **마이그레이션 시 기존 app 행의 link_url을 적절히 처리하거나 DB 제약은 생략하고 앱단 검증만**). → **1차엔 DB 레벨 "최소1개" 제약 생략, 폼+서비스 검증만**(기존 데이터 안전, YAGNI).

---

## 3. 영향 파일 (구현 순서 = 계층 순)

### Phase A — 스키마·타입 (기반)
1. **신규 마이그레이션** `supabase/migrations/20261226xxxxx_post_app_links.sql`:
   - `alter table posts add column ios_link text`, `add column android_link text`
   - nullable-safe 스킴 CHECK 2개 추가
   - ⚠️ 적용은 SQL Editor 수동(db push 금지, [[vibelab-project]] 교훈)
2. `packages/core/src/types.ts`: `Post`에 `iosLink: string | null`·`androidLink: string | null`. `RawPost`에 `ios_link`·`android_link`.
3. `preview/src/data.ts`: `Post` type에 `iosLink?`·`androidLink?`.
4. `packages/core/src/select.ts` POST_SELECT + `preview/src/lib/postService.ts` SELECT 상수: 새 컬럼 추가.
5. `packages/core/src/mappers.ts` toPost: `iosLink: raw.ios_link`·`androidLink: raw.android_link`.

### Phase B — 서비스(생성/수정 검증)
6. `packages/core/src/postService.ts`:
   - `PostInput`에 `iosLink?: string`·`androidLink?: string`.
   - `createPost`/`updatePost`: normalizeUrl로 각 링크 검증. **app 타입이면 ios/android 중 최소 1개 필수** 검증(없으면 throw). web 타입이면 ios/android 무시.
7. `preview/src/lib/postService.ts` addPost/updatePost: 동일 시그니처·검증.
8. `packages/core/src/validation.ts` normalizeUrl: **재사용**(3필드 공통), 수정 불필요.

### Phase C — 등록/수정 폼 (UI)
9. `apps/web/app/(write)/submit/SubmitForm.tsx`:
   - post_type 선택에 따라 **조건부 필드**: web→웹 링크 1칸(기존), app→iOS 링크 + Android 링크 칸(+웹 선택).
   - 클라 검증: app이면 최소 1개.
10. `apps/web/app/(write)/post/[id]/edit/` 수정 폼: 동일.
11. `preview/src/SubmitSheet.tsx`: 동일 조건부 필드(RN).

### Phase D — 작품 상세 표시
12. `apps/web/app/post/[id]/page.tsx`: app 타입이면 플랫폼별 스토어 버튼(detectPlatform 재사용, 클라 컴포넌트 필요 — 서버페이지라 작은 client 컴포넌트로). web이면 기존 "작품 보러가기".
13. `preview/src/DetailScreen.tsx` openLink: Platform.OS 보고 ios_link/android_link 우선 열기, 폴백 체인.

---

## 4. 플랫폼별 표시 로직 (상세)

```
작품 상세의 "받기/보러가기" 버튼 결정:
  if post_type == 'web':
     → link_url 버튼 "작품 보러가기 ↗"  (기존 그대로)
  if post_type == 'app':
     웹(detectPlatform):
        ios      → ios_link ?? android_link ?? link_url
        android  → android_link ?? ios_link ?? link_url
        desktop  → 있는 것 모두 버튼 나열(App Store / Play / 웹)
     앱(Platform.OS):
        ios      → ios_link ?? link_url ?? android_link
        android  → android_link ?? link_url ?? ios_link
```

---

## 5. 구현 순서 & 검증
```
A(스키마·타입) → 마이그 SQL Editor 적용 → B(서비스) → C(폼) → D(표시)
웹: pnpm --filter @vibelab/web build (next build, tsc 아님) → main push → Vercel READY
앱: tsc → 다음 앱 빌드에 반영(네이티브 무관, JS만이라 빌드 묶음)
```

- 기존 작품 8개(링크 1개뿐) 회귀 없는지 확인: web 작품은 그대로, app 작품도 link_url 폴백으로 깨지지 않음.
- app 작품 신규 등록 시 iOS/Android 2칸 동작·최소1개 검증 확인.

## 6. 범위 밖(안 함)
- DB 레벨 "app이면 최소1개" CHECK 제약(기존 행 위반 위험 → 폼·서비스 검증만). 작품 수 늘면 재검토.
- 링크 유형 무한 확장(GitHub·Figma 등) → 3칸으로 충분, YAGNI.
- (B) 설치 유도 배너는 이미 완료(별개).

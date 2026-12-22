# 출시 판정: **No-Go — 정식 홍보·가입 확대 전 아래 Blocker 해소 필요**

점검일: 2026-12-22 (Asia/Seoul). 대상: `feat/web-app-nextjs`, HEAD `ca6aafe`의 작업 트리 및 `https://vibelab.link` 공개 응답.

**확정된 Critical 취약점은 없음.** 조사 범위에서 service_role·Apple/OAuth 비밀키 노출, 실행 가능한 UGC XSS, 외부 origin으로의 콜백 리다이렉트는 발견하지 못했다. 다만 실제 보안을 강제하는 Supabase 정책·Edge 구현은 이 저장소에 없으며, 개인정보 고지에는 구체적인 결함이 있다. 이 판정은 침해 발생이나 운영 서비스의 즉각 폐쇄 필요성을 뜻하지 않는다.

## Blocker 목록

| ID | 심각도·확실성 | 출시 전에 반드시 완료할 사항 | 관련 근거 |
|---|---|---|---|
| BL-1 | **High · 보안 검증 미완료** | 운영 RLS·컬럼 GRANT·Storage 정책·RPC·Edge Function의 배포본을 검토하고, 비로그인/사용자 A/사용자 B/관리자 권한 분리 증거 확보. 특히 타인 작품 수정·삭제와 댓글 삭제, 관리자 API, 동의·가입·탈퇴를 검증해야 한다. | B-01. `packages/core/src/postService.ts:168`, `:183`, `:242`; `packages/core/src/adminService.ts:55`; `packages/core/src/authService.ts:53` |
| BL-2 | **High · 고지 누락 확정, 위법 최종 판단은 계약·처리 실태 확인 필요** | 개인정보 처리방침에 실제 웹 호스팅 수탁자와 처리 업무를 반영하고, 국외 이전 국가·수령자 연락처·목적·보유기간·거부 절차를 실제 계약 및 리전에 맞춰 구체화. 현재 문구만으로 “적법한 국외 이전”이라고 단정하지 말 것. | C-01. `packages/core/src/legal.ts:68`, `:72`; `apps/web/vercel.json:3` |

BL-1은 **취약점 악용 확인이 아니라 출시 승인에 필요한 증거 부족**이다. 서버 소유권 가드 보강(B-02)만으로 직접 Supabase API 호출까지 안전해지는 것도 아니므로, RLS 검증을 대체할 수 없다. 아래 Medium/Low 항목은 별도 명시가 없는 한 Blocker가 아닌 개선 항목이다.

## 점검 범위와 증거 해석

- `apps/web`의 서버 액션·라우트·주요 UI, `packages/core/src`의 16개 모듈, 설정·배포·Apple secret 생성 스크립트·법적 문서를 검토했다. 레거시 `src`, `public`, `scripts`는 현재 Next 서비스와 구분했다.
- **확정**: 소스 또는 읽기 전용 실행으로 확인한 사실. **조건부**: 특정 장애·데이터·RLS 설정에서 발생하는 영향. **미검증**: 운영 접근권한/테스트 계정/백엔드 구현이 없어 확인하지 못한 사항.
- 공개 HTTP GET, 소스·Git 이력 검사, 파일을 생성하지 않는 타입 검사 및 메모리 내 검증만 수행했다. 로그인·OTP 발송·업로드·삭제·관리자 처리 등 운영 데이터를 변경하는 테스트는 수행하지 않았다.
- 프로덕션 빌드·기존 Playwright 실행은 `.next`, 인증 세션, 테스트 리포트 등을 생성하므로 이번 파일 제한에 따라 실행하지 않았다. 브라우저 렌더링·실기기 접근성·OAuth 완주·세션 만료 실험 결과로 확대 해석하면 안 된다.
- 이번 작업에서 생성한 파일은 이 보고서 하나다. 시작 시 이미 존재한 `apps/web/tsconfig.tsbuildinfo` 수정 상태와 미추적 요청 문서는 그대로 두었다.

# A. 상세 코드 리뷰

## A-01 — 잘못된 작품 ID가 댓글 DB 조회까지 전달되어 정상 404 처리가 실패함

**심각도: Medium · 확정**

- **근거:** `apps/web/app/post/[id]/page.tsx:54`, `:56`, `:59`; `packages/core/src/postService.ts:374`; `packages/core/src/commentService.ts:15`. 작품 조회는 UUID를 검증하지만, 같은 `Promise.all`의 댓글 조회는 검증하지 않는다. 댓글 쿼리가 실패하면 작품 결과에 대한 `notFound()`에 도달하지 못한다.
- **확인:** 공개 GET `/post/not-a-uuid`는 HTTP 200 스트리밍 응답에 RSC 오류 digest 및 `$RX` 오류 전달 코드를 포함했다. `/u/not-a-uuid`는 404/noindex였다. 200 자체만을 오류로 판정한 것이 아니라, 잘못된 ID의 DB 오류 경로와 함께 확인했다. 실제 hydration 후 화면은 별도 관찰하지 않았다.
- **권장 조치:** 라우트 진입 즉시 `isUuid(id)`를 검사한 뒤 병렬 조회. 댓글·팔로우 목록에도 동일 경계 검증 적용. `apps/web/app/u/[id]/FollowListView.tsx:21`도 프로필 조회와 검증 없는 `listFollows`를 병렬 실행한다.

## A-02 — 댓글 삭제 실패 복원이 다른 동시 변경을 덮어씀

**심각도: Medium · 확정된 코드 경로, 운영 변경 실험 미실시**

- **근거:** `apps/web/app/post/[id]/CommentsSection.tsx:43`, `:44`, `:54`. 전체 댓글 배열을 snapshot으로 저장했다가 한 건 삭제 실패 시 전체 배열로 되돌린다. Promise rejection에는 catch도 없다.
- **영향:** 댓글 A 삭제 대기 중 댓글 B 작성/삭제가 완료된 뒤 A 삭제가 실패하면 B 변경이 화면에서 사라지거나 복원될 수 있다. 네트워크 rejection이면 삭제한 댓글이 화면에서 계속 사라져 있는 상태가 된다. DB 데이터가 이 UI 복원으로 덮어써지는 것은 아니다.
- **권장 조치:** 실패한 ID 한 건만 현재 목록에 복원하고 중복 방지. rejection도 같은 복원 경로로 처리하며 오류를 사용자에게 표시.

## A-03 — 서버 재검증 결과와 클라이언트 목록·반응 state가 동기화되지 않음

**심각도: Medium · 확정된 구조, 재현 조건은 화면 재사용 여부에 의존**

- **근거:** `apps/web/components/Feed.tsx:21`; `apps/web/app/post/[id]/CommentsSection.tsx:22`; `apps/web/app/post/[id]/PostActions.tsx:22`; `apps/web/app/post/[id]/CommentList.tsx:33`. 초기 props를 state 초기값으로만 사용한다.
- **영향:** 같은 컴포넌트가 유지된 채 `router.refresh()`/서버 액션 재검증으로 새 props가 전달되면 기존 목록·좋아요·저장 state가 남을 수 있다. 차단·관리자 숨김·다른 탭 변경을 다시 받아도 로컬 목록이 이를 무시할 수 있다.
- **추가 근거:** `apps/web/app/(write)/actions.ts:122`, `:131`의 “ISR 60초가 갱신”이라는 설명은 현재 화면의 자동 갱신을 보장하지 않는다. 루트에서 `cookies()`를 사용하며, 라이브 홈·상세 계열 응답은 `private, no-cache, no-store`였다. `revalidate=60`은 열린 클라이언트 state를 60초마다 갱신하는 타이머가 아니다.
- **권장 조치:** 서버 데이터와 로컬 낙관적 변경의 병합 규칙을 정하고, 성공 시 필요한 경로만 무효화/재조회. 사용자·리소스 변경 시 state 초기화 또는 적절한 key 적용. 낙관적 반영을 유지하되 캐시 설명과 실제 동작을 일치시킬 것.

## A-04 — 여러 비동기 UI에 오류 표시·재시도 또는 pending 해제가 없음

**심각도: Medium · 확정**

- **근거:** `apps/web/components/Feed.tsx:31`은 finally만 있고 catch/재시도 버튼이 없다. `apps/web/app/search/SearchBox.tsx:39`, `apps/web/app/explore/ExploreTabs.tsx:32`도 오류를 처리하지 않는다. `apps/web/app/(account)/settings/SettingsView.tsx:36`, `apps/web/app/(account)/settings/blocked/BlockedList.tsx:33`은 전송 예외 발생 시 pending/busy 해제를 보장하지 않는다.
- **영향:** 무한스크롤 중단, 조회 실패를 빈 랭킹으로 표시, 설정 토글·차단 해제 버튼이 계속 잠기는 현상이 가능하다. 일반적인 이벤트 핸들러의 Promise rejection을 페이지 `error.tsx`가 모두 대신 처리하지 않는다.
- **권장 조치:** 요청별 catch/finally와 명시적 오류·재시도 UI 추가. 검색 입력이 바뀌는 시점에 순번을 무효화하여 300ms debounce 대기 중 이전 검색 응답이 잠시 표시되는 것도 방지(`SearchBox.tsx:26`, `:37`).

## A-05 — 썸네일 정리가 “새 업로드”와 “사용 중인 본인 파일”을 구별하지 않음

**심각도: Medium · 메모리 내 모의 실행으로 확정**

- **근거:** `apps/web/app/(write)/actions.ts:53`, `:57`; `packages/core/src/postService.ts:172`, `:185`; `packages/core/src/uploadService.ts:95`.
- **확인:** 실제 액션과 core 코드를 메모리에서 로드하고 Storage만 mock했다. 이미 존재하는 본인 형식의 썸네일 URL과 빈 제목을 전달했을 때 등록은 실패했지만 해당 파일에 대한 `storage.remove`가 호출됐다. 네트워크/운영 파일 삭제는 없었다.
- **영향:** API 입력이 기존 본인 썸네일을 재사용하면 검증 실패만으로 사용 중 파일까지 삭제 대상으로 삼을 수 있다. 같은 파일을 여러 게시물/아바타에서 참조하는 경우에도 참조 여부를 검사하지 않는다. 타인 파일 삭제 성공은 확인되지 않았다.
- **추가:** `apps/web/app/(write)/submit/SubmitForm.tsx:73`, `:83`은 수정 실패 시 신규 업로드를 정리하지 않는다. `packages/core/src/profileService.ts:192`에는 교체 전 아바타 정리가 없고, `uploadService.ts:101`은 반환된 Storage error도 확인하지 않는다. `SubmitForm.tsx:46`, `EditProfileForm.tsx:40`의 object URL 해제도 없다.
- **권장 조치:** 업로드 작업 ID/참조 상태로 이번 작업의 미사용 파일만 정리. DB 변경 확정 및 참조 검사 후 기존 파일 삭제, 실패한 정리는 재시도 가능한 작업으로 관리. 미리보기 교체·unmount 시 object URL 해제.

## A-06 — 탐색·프로필·댓글·저장 목록의 제한을 사용자에게 알리지 않음

**심각도: Medium · 확정**

- **근거:** `apps/web/app/explore/page.tsx:18`은 최신 24개를 받고 cursor를 버린다. `ExploreTabs.tsx:20`에는 다음 페이지가 없다. `packages/core/src/profileService.ts:52`, `commentService.ts:17`, `postService.ts:299`, `followService.ts:36`에는 200개 제한, `notificationService.ts:7`에는 50개 제한이 있다.
- **영향:** 비로그인 사용자의 주된 탐색 경로에서 오래된 작품으로 계속 이동할 수 없다. 프로필 작품 수(`apps/web/app/u/[id]/page.tsx:78`)와 댓글 수(`CommentsSection.tsx:61`)는 실제 전체 수가 아니라 로드된 배열 길이여서 상한 초과 시 부정확하다. 현재 데이터가 상한을 넘었다는 의미는 아니다.
- **권장 조치:** cursor/더보기와 실제 count를 구분. 상한을 유지한다면 “최근 N개”임을 표시.

## A-07 — 관리자 장애가 “신고 없음”으로 표시되고 숨김 처리와 신고 완료가 비원자적임

**심각도: Medium · 확정**

- **근거:** `apps/web/app/admin/page.tsx:27`은 조회 실패를 빈 배열로 바꾸고, `AdminConsole.tsx:75`는 이를 “처리 대기 중인 신고가 없어요”로 표시한다. `packages/core/src/adminService.ts:112`, `:121`은 콘텐츠 숨김과 신고 상태 변경을 별도 쿼리로 실행한다.
- **영향:** 장애 중 신고 누락을 인지하기 어렵고, 첫 쿼리 성공/두 번째 실패 시 상태가 어긋난다. `target_type='user'`는 실제 제재 없이 status만 resolved로 바뀌는데 UI 버튼은 “숨김 처리”다(`AdminConsole.tsx:113`).
- **권장 조치:** 조회 실패·없음 구분 및 재시도. 관리자 권한을 검증하는 트랜잭션/RPC에서 DB의 신고 대상과 함께 처리하고, 실제 수행한 제재와 완료 문구를 일치시킬 것.

## A-08 — dynamic import는 초기 깜빡임을 유발한다고 단정할 수 없지만 실패 경로가 부족함

**심각도: Low · 방어 부족 확정, 실제 로그인 깜빡임 미재현**

- **근거:** `apps/web/app/layout.tsx:25`에서 검증한 user를 전달하고 `providers.tsx:24`가 초기값으로 사용한다. 따라서 정상 SSR 첫 화면을 무조건 비로그인으로 그리는 구조는 아니다. `providers.tsx:29`의 prop 동기화, `:39`의 active 가드와 unsubscribe도 있다.
- **잔여 문제:** `providers.tsx:39`, `:43`의 import/getUser에 rejection 처리 없음. getUser의 null 결과는 무시한다(`:44`). `NavBar.tsx:48`도 chunk 로드 실패 시 로그아웃 안내·재시도 상태가 없다. 서로 다른 세션 이벤트와 서버 props 갱신의 순서에 대한 회귀 테스트는 없다.
- **권장 조치:** 로드/조회 실패를 처리하고 세션 상태의 우선순위를 정의. 느린 chunk·서버액션 로그인 직후·다른 탭 로그아웃·만료 세션의 UI를 검증. null 결과를 무조건 적용해 네트워크 장애를 로그아웃으로 오인하는 수정도 피해야 한다.

## A-09 — 타입 강제 변환과 중복 원격 조회가 유지보수·성능 검증을 약화함

**심각도: Low · 확정**

- **근거:** `packages/core/src/postService.ts:69`, `profileService.ts:54`, `adminService.ts:64` 등은 DB 반환 구조를 `as unknown as`/generic cast로 신뢰한다. `SupabaseClient`에 Database schema generic이 없다. 앱/core 실행 소스의 명시적 `any`는 검색 범위에서 발견하지 못했다.
- **왕복:** `apps/web/app/u/[id]/page.tsx:20`, `:42`가 같은 프로필·작품을 각각 조회한다. 설정 페이지 `:21`의 각 서비스가 다시 `getUser()`를 호출한다. 일반 쓰기도 액션과 core에서 각각 조회한다. 이는 행마다 발생하는 전형적인 N+1과 구분되는 중복 왕복이다. 상세 작품의 React `cache()`와 좋아요 배치 조회는 이미 개선돼 있다.
- **권장 조치:** DB 생성 타입과 외부 응답의 최소 런타임 검증 도입. 검증된 user/request 범위 memoization을 전달하여 중복 인증 왕복을 줄이되 요청 간 세션 공유 캐시는 금지. 폐기된 설명·사용되지 않는 래퍼도 실제 호출 관계에 맞춰 정리.

# B. 보안 점검 — 출시 전 최우선

## B-01 — 최종 권한 경계인 운영 RLS·Edge Function을 이 저장소만으로 검증할 수 없음

**심각도: High · 검증 미완료 / BL-1**

- **근거:** 추적 파일에 SQL migration/RLS 정의가 없다. `packages/core/src/authService.ts:34`, `:53`, `:87`, `:96`은 `send-otp`, `verify-email-code`, `my_consent_status`, `save-consent`를 호출한다. `profileService.ts:216`의 `delete-account`, `adminService.ts:55`의 `admin-api` 구현도 없다. `uploadService.ts:69` 등의 정책 설명은 주석이며 운영 정책의 증거가 아니다.
- **중요성:** 공개 publishable 키를 가진 사용자는 웹 액션을 거치지 않고 Supabase API를 호출할 수 있다. 웹의 getUser·입력 검증이 있더라도 DB/Storage/Edge 권한이 최종적으로 강제되어야 한다.
- **판정 한계:** 타인 데이터 수정·삭제, 관리자 권한 획득, 개인정보 노출이 실제 가능하다고 확정하지 않았다. 반대로 웹 코드의 RLS 주석만으로 안전하다고 승인할 수도 없다.
- **권장 조치 및 종료 기준:** 운영에 적용된 정책·GRANT·RPC/Edge 배포 버전을 확보하고, 격리된 테스트 데이터로 다음 매트릭스의 성공/거부 결과를 보관한다. 운영 사용자 데이터로 파괴적 검증하지 말 것.

| 검증 대상 | 필수 확인 내용 |
|---|---|
| posts / comments | 타인 UPDATE/DELETE 거부, INSERT 작성자 위조 거부, 작성자 변경·status·카운터 등 보호 필드의 임의 변경 거부, 공개 SELECT의 hidden/removed 및 차단 정책 |
| profiles | 자신의 허용 필드만 UPDATE, `is_admin`·동의시각·역할 등의 임의 변경 거부, 이메일·민감 필드 직접/조인 SELECT 차단. FK 조인이 RLS를 자동 우회한다는 주석은 신뢰하지 말 것 |
| likes / saves / follows / comment_likes / blocks | 관계 행의 사용자 ID를 `auth.uid()`로 제한, 타인 관계 조회·삭제 범위 확인, 중복·자기참조·존재하지 않는 대상 제약 |
| notifications / reports / errors | 수신자·신고자·관리자별 SELECT/UPDATE 범위, 관리자에게만 필요한 필드·테이블의 GRANT, 일반 사용자의 관리자 변경 거부 |
| Storage thumbnails | bucket 고정, 업로드/삭제/덮어쓰기의 `{auth.uid()}/` 소유 경로 강제, 경로 깊이·타입·크기 제한, 다른 사용자의 객체 제거 거부, 업로드 횟수/용량 통제 |
| RPC / view | 공개된 RPC의 호출권한, 인증 사용자 직접 확인, SECURITY DEFINER 사용 시 제한된 권한·고정 search_path, view의 실제 권한 실행 방식 확인 |
| admin-api | 비로그인/일반 사용자에 401/403, 서버가 판정한 관리자만 각 action 허용, body의 역할/대상 신뢰 금지. 현재 웹의 `isAdmin()`은 usage_stats의 HTTP 성공 여부에 의존 |
| send-otp / verify-email-code | 이메일/IP별 발송·시도 제한, 코드 TTL·단회 사용·재사용 방지, 가입 및 필수 동의의 서버 검증. 실제 코드/비밀번호를 로그에 남기지 않는지 확인 |
| save-consent / delete-account | 본인 JWT에서 대상 결정, 필수 동의 boolean·버전·서버 시각 관리, 탈퇴 시 Auth/DB/Storage/백업 처리 범위와 실패 복구 확인 |

## B-02 — 작품 수정·삭제와 댓글 삭제에 서버 소유권 가드가 없음

**심각도: Medium · 심층방어 누락 확정, IDOR 악용은 미확인**

- **근거:** `apps/web/app/(write)/actions.ts:72`, `:85`, `:134`는 로그인만 검사한다. `packages/core/src/postService.ts:168`, `:183`, `:242`의 변경 조건은 리소스 `id`뿐이고 작성자 조건이 없다.
- 수정 화면의 `apps/web/app/(write)/post/[id]/edit/page.tsx:27`과 클라이언트의 본인 메뉴 검사는 액션 직접 호출의 소유권 검증을 대신하지 않는다. 특히 DELETE는 RLS에 의해 0행이 삭제되어도 error가 없으면 성공으로 응답할 수 있다.
- **정상인 다른 경로:** 프로필 갱신은 `profileService.ts:192`에서 자신의 ID로 한정한다. 관계 삭제도 likes/saves/follows/blocks/notifications에서 자신의 ID 조건이 있다. 썸네일 정리는 본인 경로를 검사한다.
- **권장 조치:** 검증된 user와 작성자 조건을 같은 변경 쿼리에 넣고 영향받은 행을 확인. 관리자 예외는 별도 검증된 경로로 분리. RLS에도 동일한 권한 조건을 유지. 현재 서비스의 실제 IDOR 여부는 BL-1에서 확인.

## B-03 — 필수 동의의 서버 측 강제가 미들웨어와 외부 구현에 집중됨

**심각도: Medium · 액션 가드 누락 확정, 우회 성공 미검증**

- **근거:** `apps/web/middleware.ts:62`, `:65`의 전역 게이트 및 `auth/callback/route.ts:47`은 fail-closed다. 그러나 `apps/web/app/(write)/actions.ts:37`와 업로드·계정 액션은 getUser만 검사하고 `needsConsent`를 검사하지 않는다. `apps/web/app/(auth)/actions.ts:73`도 필수 필드가 엄격한 boolean true인지 검증하지 않고 Edge로 전달한다.
- **영향:** 미들웨어가 적용되지 않는 실행 경로나 직접 Data API 요청에서 미동의 쓰기를 막는지는 DB/Edge에 달렸다. 게이트 면제 `/login`, `/signup`, `/auth`, `/consent` 등의 존재만으로 실제 우회가 성립한다고 단정하지 않았다.
- **권장 조치:** 콘텐츠 쓰기 진입점에 동의 확인을 추가하고, 직접 DB/Storage 요청에서도 필요한 제한을 강제. 동의 저장·로그아웃·탈퇴는 동의 없이 접근할 수 있는 예외로 설계. Next 공식 가이드도 권한 검사를 데이터 접근 가까이에 둘 것을 권고한다. [Next.js 보안 공지](https://nextjs.org/blog/december-2026-security-release)

## B-04 — 숨김 댓글과 차단 콘텐츠의 읽기 방어가 RLS에만 의존함

**심각도: Medium · 쿼리 누락 확정, 실제 노출 여부 미검증**

- **근거:** `packages/core/src/adminService.ts:117`은 댓글 status를 hidden으로 바꾸지만 `commentService.ts:15`에는 status 조건이 없고 `select.ts:15`에도 status가 없다. `moderationService.ts:64`는 차단 관계만 생성한다. 피드/댓글 서비스에는 별도의 차단 필터가 없다.
- **영향:** RLS가 active 및 차단 조건을 적용하지 않으면 숨김·차단 콘텐츠가 계속 보인다. 관리자/작성자가 hidden 행을 읽을 수 있는 정책이면 일반 사용자 화면과 관리 화면을 구분하지 않은 쿼리가 이를 렌더링할 가능성도 있다.
- **권장 조치:** 일반 댓글 조회에 명시적인 활성 상태 조건을 적용하고, 차단 필터 정책을 DB와 앱에서 일관되게 정의. 실제 정책이 이미 막는다면 그 증거를 남기고 과도한 이중 쿼리는 피할 것.

## B-05 — 인증·공개 조회 입력과 남용 제한의 검증 근거가 불완전함

**심각도: Medium · 웹 경계 부족 확정, 운영 제한 여부 미검증**

- **근거:** `apps/web/app/(auth)/actions.ts:26`, `:36`, `:65`; `apps/web/app/actions.ts:16`, `:21`; `packages/core/src/postService.ts:428`. 타입 선언은 런타임 검증이 아니다. 가입 password/nickname/consent의 검증은 주로 폼 및 외부 Edge에 있고, 검색 길이와 랭킹 enum에 명시적 서버 경계 검증이 없다.
- **확인된 방어:** 글 제목·설명·댓글·신고 길이, post type, URL, 태그 정규화는 서버 core에서 검사한다. 커서 정규식과 검색 값 escaping이 있어 확인 범위에서 PostgREST 논리식 주입은 발견하지 못했다. `next.config.ts:10`에 4MB 액션 본문 제한도 있다.
- **미검증:** OTP/로그인 시도·업로드 쿼터·검색 호출 제한은 Supabase/Vercel/Edge 설정 자료가 없어 판정할 수 없다. 웹 소스에 limiter가 없다는 이유만으로 제한이 전혀 없다고 단정하지 않는다.
- **권장 조치:** 입력 스키마·UUID·최대 길이·엄격 boolean 검증을 신뢰 경계에 배치. 인증/OTP/업로드 제한은 운영 설정과 실제 거부 결과로 입증. 현재 최소 비밀번호 6자(`signup/validation.ts:8`)는 길이 정책 보강과 재사용·유출 비밀번호 차단 여부를 검토하되, 이번 점검에서 비밀번호 공격 실험은 하지 않았다.

## B-06 — 이미지 URL의 http(s) 허용은 추적 요청 차단이 아님

**심각도: Low · 확정**

- **근거:** `packages/core/src/seo.ts:19`, `mappers.ts:12`는 스킴만 검사한다. `followService.ts:41`, `notificationService.ts:53`, `moderationService.ts:104`는 avatar URL을 그대로 반환하고 각 UI의 `<img>`가 로드한다.
- **영향:** 기존/OAuth/직접 API 경유 외부 이미지 값이 있으면 외부 호스트에 브라우저 요청이 발생한다. 스킴 검사로 추적 픽셀까지 차단된다는 mapper 주석은 부정확하다. `<img src>`에 값이 들어간다는 사실만으로 실행 가능한 XSS라고 판정하지 않는다.
- **권장 조치:** 이미지 정책을 공통 mapper에 적용하고, 허용 호스트·HTTPS·리퍼러 정책을 실제 OAuth 아바타와 양립하도록 정의. 신규 업로드의 소유 경로 검사와 기존 URL 예외는 별도로 관리.

## B-07 — CSP는 iframe 방어만 제공함

**심각도: Low · 확정 / 추가 방어 권고**

- **근거:** `apps/web/next.config.ts:33` 부근의 CSP는 `frame-ancestors 'none'`뿐이며 라이브 응답과 동일하다. HSTS, nosniff, X-Frame-Options, Referrer-Policy, Permissions-Policy는 확인됐다.
- **영향:** 현재 CSP는 script-src/base-uri/object-src 등의 실행·주입 제한을 제공하지 않는다. 기존 React escaping과 URL 검증의 존재를 부정하는 항목이 아니며 CSP 부재만으로 XSS를 확정하지 않는다.
- **권장 조치:** Report-Only로 실제 필요 리소스를 수집한 후 nonce/hash 기반 script 정책, base-uri/object-src, 이미지·연결 허용 범위를 점진 적용. OAuth와 Next hydration 회귀 확인.

## B-08 — Apple secret 스크립트의 출력·보관 안전장치가 제한적임

**심각도: Low · 운영상 개선 / 유출 발견 없음**

- **근거:** `scripts/apple-client-secret.mjs:43`은 외부 `.p8` 파일을 읽고 `:77`에서 생성 JWT를 stdout으로 출력한다. `.gitignore:1` 이후 규칙에는 `.env.local`과 테스트 세션 제외가 있으나 `.p8`/`.pem` 패턴은 없다.
- **판정:** Team ID/Key ID/Service ID 예시와 Supabase 프로젝트 URL은 비밀키 자체가 아니다. 스크립트에 하드코딩된 private key/실제 client secret은 없고 웹 import 경로에서도 발견되지 않았다. Node 표준 서명 API와 JOSE용 출력 인코딩을 사용하는 기존 구현을 확인했으며 실제 비밀키를 실행하거나 JWT를 발급하지 않았다. `node --check`는 통과했다.
- **권장 조치:** `.p8`의 저장소 외부 보관 및 권한 제한, 로그 수집 CI에서 실행 금지, 실수 커밋 예방 규칙 추가. secret 만료일·교체 책임자·교체 후 로그인 검증을 운영 체크리스트로 관리. 웹 OAuth secret은 주기 갱신이 필요하다. [Supabase Apple 로그인 문서](https://supabase.com/docs/guides/auth/social-sign-in/auth-apple)

## 보안 항목별 확인 결과

| 항목 | 결과와 파일 근거 |
|---|---|
| service_role / Supabase secret / OAuth secret / Apple private key | **발견 없음(조사 범위 한정).** 현재 추적 파일 306개, 전체 ref에 도달 가능한 과거 blob 353개에 대해 PEM·Supabase secret·Google OAuth secret·JWT 패턴 검사. 일치하는 민감키 없음. 짧거나 임의 형식인 모든 비밀의 부재를 증명한 것은 아님 |
| NEXT_PUBLIC 오용 | `apps/web/lib/supabase/env.ts:6`의 URL·키와 `lib/site.ts:6`의 origin만 확인. 로컬 ANON_KEY 이름의 실제 값은 publishable 유형. 라이브 로그인/가입/동의 JS에서도 publishable 유형 확인. 실제 값은 보고서에 복사하지 않음 |
| 클라이언트 번들 | 홈 직접 참조 9개 JS 및 로그인·가입·동의·탐색·검색 직접 참조 16개 JS 검사(중복 포함, 전체 동적 chunk 전수 검사는 아님). 민감키 패턴 없음. 서버 전용 admin/Apple secret이 번들에 들어간 증거 없음 |
| 서버 액션 로그인 | 일반 쓰기·업로드·프로필·알림·차단 해제·탈퇴에 `getUser` 가드 확인. 가입/로그인은 본질적으로 비인증 경로. 관리자 3개 쓰기는 `apps/web/app/admin/actions.ts:18`의 requireAdmin 사용 |
| 관리자 | getUser + isAdmin의 서버 가드 존재. 실제 admin-api 권한·HTTP 응답 계약·DB 관리자 정책은 BL-1. `isAdmin`은 `data.error`가 아닌 HTTP 에러 여부만 본다(`adminService.ts:55`) |
| IDOR / Storage | 프로필 및 개인 관계는 자기 ID 조건. 작품/댓글 변경은 B-02. `uploadService.ts:52`의 업로드 경로는 서버 user ID로 생성. `isOwnedThumbnailUrl`의 프로젝트/bucket/소유자 prefix 및 단일 파일 패턴 검사 확인. 메모리 내 본인/타인/외부 host/상위 경로/query URL 5건 기대대로 통과/거부 |
| UGC XSS | 작품·댓글·프로필 텍스트는 JSX 렌더. `dangerouslySetInnerHTML` 2곳은 모두 `safeJsonLd` 적용(`post/[id]/page.tsx:82`, `u/[id]/page.tsx:49`). script 종료 문자열 escaping 확인. 실행 가능한 XSS 발견 없음 |
| 작품 링크 스킴 | 저장 전 `normalizeUrl`, 출력 직전 `safeUrl` 검사(`postService.ts:100`, `:156`, `post/[id]/page.tsx:61`). 외부 링크 `noopener noreferrer nofollow`. javascript/data/vbscript/file 입력의 반환값은 null 또는 http(s) URL이며 실행 스킴으로 출력되지 않음을 확인 |
| auth/callback 오픈 리다이렉트 | `route.ts:13`은 내부 절대경로·역슬래시·정규화 결과와 origin을 확인. 공유 `safe-next.ts:6`도 출력 경로 재검사. 두 함수에 정상/외부/제어문자/인코딩 경계 사례 합계 36회 적용해 최종 origin 유지 확인. OAuth 완주 실험은 아님 |
| 미들웨어 조기 반환 | `middleware.ts:40`은 세션 쿠키 없는 공개 읽기만 생략. 쿠키가 있다는 사실만으로 인증하지 않고 이후 getUser 수행. 보호 페이지 자체 가드 존재. `.well-known` 예외는 실제 공개 AASA에 필요. 인증 우회 성공 증거 없음 |
| 세션 갱신 쿠키 | redirect의 쿠키 복사(`middleware.ts:93`) 확인. request.cookies를 직접 갱신하지 않는 차이는 있으나 설치된 Next 15.5.31의 `request-store.js:48` 및 `resolve-routes.js:422`가 middleware Set-Cookie를 요청 cookies에 합친다. 이를 곧바로 “세션 갱신 실패 확정”으로 분류하지 않음 |
| 로그아웃 | 설치된 auth-js 2.121.0의 `GoTrueClient.ts:4132`는 local scope에서 네트워크 전에 세션 제거. 일반 네트워크 장애만으로 반드시 세션이 남는다는 판정은 배제. chunk/예외 UX는 A-08 |
| 보안 설명의 정확성 | `authService.ts:103`, `(auth)/actions.ts:83`의 HttpOnly 설명은 기본 SSR 쿠키 설정(httpOnly false)과 다름. `(auth)/actions.ts:5`의 “비밀번호가 브라우저 네트워크 탭에 안 남음”도 틀림: 서버액션 요청 본문에 전달됨. 현재 구조 자체를 이 이유만으로 취약점이라고 하지는 않으며, 문서·로그 마스킹 전제를 수정해야 함 |
| 알려진 프레임워크 패치 | `pnpm-lock.yaml:65` 및 설치본 Next 15.5.31 확인. 2026-12-15 공식 보안 수정 버전과 일치. package.json의 `^15.1.3`만 보고 구버전 취약점으로 오판하지 않음. 라이브 빌드의 정확한 lock/버전은 배포 기록 확인 필요. [공식 공지](https://nextjs.org/blog/december-2026-security-release) |

OWASP 관점에서 가장 큰 남은 확인 항목은 접근통제(B-01~04), 인증/남용 제한(B-05), 설정(B-07~08), 보안 로그·관측(A-04/A-07)이다. 조사한 경로에서 명령 실행, 사용자 지정 서버 URL fetch, UGC SQL 문자열 실행은 발견하지 못했다. 외부 이미지의 브라우저 로드를 서버 SSRF로 분류하지 않았다.

# C. 사실성·법규 위배 점검

법적 평가는 2026-12-22 기준 공개 법령과 구현의 대조이며 확정적인 법률 의견이 아니다. 사업 형태·실제 개인정보 흐름·계약·운영 설정이 필요한 부분은 조건부로 표시했다.

## C-01 — 개인정보 처리 위탁·국외 이전 고지가 현재 웹 운영을 충분히 반영하지 못함

**심각도: High · 누락 확정 / BL-2**

- **근거:** `packages/core/src/legal.ts:68` 수탁자 목록은 Supabase·Google·Apple만 열거한다. `apps/web/vercel.json:3`과 라이브 `x-vercel-id`는 Vercel 호스팅 사용을 확인해 준다. 로그인·가입 입력은 웹 서버 액션을 통과한다(`apps/web/app/(auth)/actions.ts:26`, `:36`, `:53`). 웹 호스팅의 처리 업무가 고지에서 빠져 있다.
- `legal.ts:72`의 이전 국가가 “수탁자의 서버 소재 국가”로만 되어 있고 수령자의 연락처도 없다. 위탁/보관의 계약 이행 필요성을 적는 것만으로 구체적인 국외 이전 고지가 충족되지는 않는다. 실제 Supabase DB 리전, Edge 실행지, 호스팅/로그/SMTP/지원 접근 국가는 검증하지 못했다. `icn1` 설정만으로 모든 개인정보 처리가 국내에 한정된다고 판단할 수 없다.
- **권장 조치:** 실제 흐름별로 수탁자·업무·이전 항목·국가·일시/방법·수령자 연락처·목적·보유기간·거부 방법/영향을 작성. 소셜 로그인 사업자의 역할도 실제 계약에 맞춰 구분. 계약 이행에 필요한 국외 위탁·보관의 공개 방식 요건과 별도 동의가 필요한 경우를 구분해야 하며, 모든 국외 이전에 별도 체크박스가 무조건 필요하다고 판단한 것은 아니다. [개인정보 보호법 제28조의8](https://www.law.go.kr/법령/개인정보보호법/제28조의8), [제30조](https://www.law.go.kr/lsLinkCommonInfo.do?lsJoLnkSeq=1006185717)

## C-02 — 동의를 거부한 소셜 가입자의 탈퇴 경로가 화면에서 막힘

**심각도: Medium · 경로 제한 확정, 실제 계정 보관 처리 미검증**

- **근거:** `apps/web/app/auth/callback/route.ts:42`에서 세션을 만든 뒤 동의 화면으로 이동한다. `middleware.ts:62`의 예외에 `/settings`가 없고 `ConsentForm.tsx:101`에는 로그아웃만 있다. 반면 `legal.ts:84`는 철회·파기를 설정의 계정 삭제로 안내한다.
- **영향:** 미동의 상태에서 안내된 웹 탈퇴 기능에 가려면 먼저 동의해야 하는 모순이 있다. 로그아웃은 이미 생성된 Auth 계정이나 프로필 삭제와 다르다. 이메일 문의 연락처는 있어 모든 권리 행사 수단이 없다고 단정하지 않는다.
- **권장 조치:** 미동의 사용자도 본인 계정 삭제/삭제 요청을 할 수 있는 경로 제공. 중도 이탈·미성년 확인 계정의 최소 보유 및 정리 정책 명시. 만 14세 미만 가입을 받지 않는 정책과 체크박스는 존재하나(`legal.ts:80`, `ConsentForm.tsx:78`), 엄격한 서버 검사·후속 파기는 BL-1에서 검증해야 한다. 체크박스만을 이유로 법 위반을 확정하거나 별도 실명인증을 무조건 요구하지 않는다. [개인정보 보호법](https://www.law.go.kr/LSW/lsInfoP.do?lsId=011357)

## C-03 — 즉시 파기·보유기간·문의 경로를 운영 실태와 다시 맞춰야 함

**심각도: Medium · 문구/화면 불일치 확정, 실제 보관·삭제 결과 미검증**

- **근거:** `packages/core/src/legal.ts:60`은 이미지까지 즉시 삭제 및 백업 순차 삭제를 설명하지만 백업의 최대 잔존기간·실제 삭제 작업은 없다. `profileService.ts:216`은 외부 delete-account를 호출할 뿐이어서 이를 입증하지 못한다. 일반 이미지 정리의 누락은 A-05에 별도 기록했다.
- `legal.ts:88`의 “설정 > 문의하기”는 현재 `SettingsView.tsx:49` 이후 화면에 없다. 이메일 주소는 제공되므로 연락처 자체의 부재는 아니다. 공개 프로필·작품·댓글이 비회원에게 보인다는 점과 선택적 마케팅 동의의 실제 처리 범위도 더 분명히 설명하는 편이 좋다.
- 접속 로그 3개월은 모든 무료 웹사이트에 일률적으로 적용되는 기간이라고 단정할 수 없다. 적용 대상인 전기통신사업자 및 자료 종류에 관한 규정과 실제 운영자 지위를 확인해야 한다. 전자상거래 분쟁 기록 3년 역시 거래 발생·적용 여부를 확인하고, 수집하지 않는 기록을 있는 것처럼 쓰지 말 것. [통신비밀보호법 시행령 제41조](https://www.law.go.kr/LSW/lsLinkCommonInfo.do?chrClsCd=010202&lspttninfSeq=121362)
- **권장 조치:** Auth/DB/Storage/로그/백업별 항목·보유 근거·최대 기간·삭제 검증 절차를 명시. 미동의 가입 데이터도 포함. 문의 UI를 제공하거나 문구를 실제 이메일 경로로 수정. 마케팅은 기본 미선택이고 방침에 철회 연락처가 있어 강제 동의로 판정하지 않았다.

## C-04 — 일부 홍보·운영 문구가 확인 가능한 기능보다 넓게 표현됨

**심각도: Medium · 아래 확정/미검증 구분**

| 문구·근거 | 판정 | 권장 조치 |
|---|---|---|
| “오늘의 작품” 숫자 — `components/home/Hero.tsx:14`, `:64`, `:66` | **확정:** 날짜 필터 없는 최신 페이지의 배열 길이(최대 24)를 표시. 오늘 등록 수가 아님 | “둘러볼 작품” 등 정확한 이름 또는 실제 당일 집계 |
| “실시간 랭킹” — `lib/site-content.ts:61` | **미검증/과장 위험:** 웹은 rankings 테이블 조회 후 탭별 캐시. 자동 갱신 구독/폴링이 없고 랭킹 산출 작업은 저장소에 없음 | 실제 갱신 주기 확인 후 표시하거나 실시간 갱신 구현 |
| “모든 기능을 웹과 앱 어디서나 그대로” — `components/home/Sections.tsx:99` | **확정된 표현 범위 문제:** 웹 푸시는 `notificationService.ts:3`에서 미지원으로 설명. 웹의 댓글/사용자 신고 UI도 없음 | 실제 공통 기능만 열거하고 앱 전용 기능 구분 |
| “작품·댓글·프로필 등에서 신고”, “24시간 이내 삭제·제한” — `legal.ts:33` | **일부 확정/일부 미검증:** `PostMenu.tsx:43`은 작품 신고만 사용. `CommentList.tsx:87`은 좋아요/본인 삭제뿐이고 프로필에도 신고 UI가 없다. 24시간 처리 운영체계는 확인 불가 | 댓글·사용자 신고 진입점 제공. 운영 인력·알림·에스컬레이션으로 약속을 이행하거나 실제 정책에 맞게 수정 |

“세계최초”, “100% 안전” 등 서비스 자체의 보안·최상급 홍보 주장은 현재 Next 홈/소개/OG 문구에서 발견하지 못했다. UGC 제목에 등장하는 “실시간” 등의 표현을 서비스 운영자의 주장으로 계산하지 않았다. “심사 없이 공유”는 직접 게시 흐름과 일치하지만 DB trigger까지 확인한 결과는 아니다.

## C-05 — 약관의 저작권 귀속과 홍보 이용권 범위가 지나치게 단순함

**심각도: Medium · 문구 확정, 개별 콘텐츠 권리 침해 미확인**

- **근거:** `packages/core/src/legal.ts:29`은 모든 게시 작품의 저작권이 해당 회원에게 귀속된다고 표현하고 운영·홍보용 복제/노출 이용권을 포괄적으로 부여받는다. AI 결과물의 권리 성립, 공동 제작물, 제3자 코드·이미지 권리가 자동으로 업로더에게 귀속되는 것은 아니다.
- **권장 조치:** 회원이 적법하게 보유/허락받은 권리 범위로 한정하고 제3자 권리 유지를 명확히 할 것. 서비스 내 표시와 외부 홍보의 범위·기간·탈퇴 후 처리도 구체화. 약관 변경 공지 기간, 회원 탈퇴, 제재 통지/이의제기 및 외부 링크 책임 범위도 실제 운영 정책에 맞춰 보완. 인간의 창작적 기여 여부에 따라 AI 활용 결과물의 보호 범위가 달라진다. [생성형 AI 활용 저작물 등록 안내서](https://ai.wiseuser.go.kr/uploads/information/생성형_인공지능_활용_저작물의_저작권_등록_안내서.pdf)

## C-06 — 사업자 정보는 존재함; 전자상거래 표시의무 위반은 확정할 수 없음

**심각도: Low · 운영 확인 사항**

- **근거:** `apps/web/lib/site-content.ts:15` 및 `components/home/Sections.tsx:129`에 상호·대표자·사업자등록번호·문의 이메일이 있고, `legal.ts:88`에 개인정보 보호책임자 이름/이메일이 있다. “운영주체·연락처 전혀 없음”은 사실이 아니다.
- 현재 웹 코드에서 결제·판매·유료 구독 흐름은 발견하지 못했다. 무료 커뮤니티라는 사실만으로 모든 법적 의무가 면제되는 것은 아니지만, 전자상거래 사이버몰 해당 여부 확인 없이 주소·통신판매번호 부재를 위법이라고 확정할 근거도 없다. [전자상거래법 제10조](https://www.law.go.kr/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1029561823)
- **권장 조치:** 사업자 정보의 실제 등록 내용·문의 수신 운영을 확인. 약관 계약 당사자도 서비스명뿐 아니라 운영자와 연결. 유료화·중개·판매 도입 시 적용 의무와 추가 정보를 다시 검토. 사업자등록번호 진위는 이번 점검에서 조회하지 않았다.

## C-07 — 현재 웹의 이미지·폰트 권리 침해 증거는 없으나 출처 관리 필요

**심각도: Low · 라이선스 이행 확인 사항**

- **근거:** `apps/web/app/layout.tsx:4`부터 @fontsource의 Inter/Space Grotesk/JetBrains Mono를 self-host한다. 설치된 세 패키지의 LICENSE를 확인했으며 SIL OFL 고지가 존재한다. `src/sections/Hero.tsx:9`, `src/sections/Showcase.tsx:35`의 Unsplash 사용은 레거시 Vite 영역이다. 현재 Next의 썸네일 없는 경우는 이니셜/그라데이션(`packages/core/src/mappers.ts:26`).
- **판정:** 현재 Next 소스에서 pravatar 또는 Unsplash 사진을 기본 대체 이미지로 넣는 흐름은 발견하지 못했다. DB에 저장된 UGC 이미지의 권리 및 레거시 사진별 출처·라이선스는 전수 검증하지 못했다. 폰트 파일 배포 시 라이선스 고지의 실제 전달 형태도 확인 필요.
- **권장 조치:** 폰트 저작권·라이선스 고지를 배포 산출물과 함께 유지. 외부 사진·로고는 출처/사용 조건 목록 관리. UGC 신고·삭제 절차를 실사용 가능하게 운영하고, 이미지를 올렸다는 이유만으로 사용권이 증명됐다고 판단하지 말 것.

# D. 최종 오픈 체크리스트

## D-01 — 이전 정적 법적 문서 URL이 현재 도메인에서 404

**심각도: Medium · 라이브 확인**

- **근거:** 저장소의 `public/privacy.html:8`, `public/account-deletion.html:41`, `public/child-safety.html:1`은 루트 Vite public에 있다. Next 배포 기준은 `apps/web/vercel.json:3`이며 해당 이전 경로를 매핑하는 redirects 설정은 `apps/web/next.config.ts:3` 이후에 없다.
- **확인:** `https://vibelab.link/privacy.html`, `/account-deletion.html`, `/child-safety.html`이 404. 현재 `/privacy`, `/terms`는 200이며 홈의 내부 링크도 이 신규 경로를 사용한다.
- **중요한 구분:** 공개 App Store 페이지에서 확인한 개인정보 링크는 현재 `https://longpapa82-cyber.github.io/vibelab-web/#privacy`였다. 따라서 위 404만으로 “App Store 개인정보 링크도 깨졌다”고 판정하지 않는다. 이전 앱 빌드·심사 콘솔·외부 문서가 어느 URL을 사용하는지는 추가 확인해야 한다.
- **권장 조치:** 기존 공개 URL을 대응 문서로 영구 이동시키고, 삭제 안내·아동 안전 페이지는 실제 제공 경로를 유지. 앱·스토어·이메일 템플릿 링크를 최신 도메인과 대조. 개인정보 문서가 서로 다른 도메인/버전으로 유지되지 않게 정리.

## D-02 — 키보드 접근과 컨트롤 이름·상태에 일부 누락

**심각도: Medium · 소스 기반 확정, 스크린리더 실기기 미검증**

- **근거:** `apps/web/app/(account)/settings/profile/EditProfileForm.tsx:109`, `:115`의 “사진 변경”은 focus 불가능한 label + display:none input이어서 키보드만으로 선택하기 어렵다. 작품 업로드는 visually-hidden input을 사용해 이 문제와 구분된다(`(auth)/auth.css:287`).
- `post/[id]/PostActions.tsx:73`의 좋아요 버튼 접근 가능한 이름은 숫자뿐이다. `PostMenu.tsx:64`의 이름은 `⋯`이고 role=menu에 menuitem·화살표/Escape·포커스 복원 처리가 없다. `SettingsView.tsx:79`의 알림 토글은 현재 상태를 aria-pressed/checked로 알리지 않는다. 폼 오류 대부분에도 role=alert/aria-live 또는 입력과 오류 연결이 없다.
- **권장 조치:** 파일 선택을 키보드 동작 가능한 버튼/visually-hidden input으로 구성. 명확한 버튼 이름, 선택 상태, 오류 연결·알림을 제공. 탭·메뉴의 role을 쓸 때 필요한 키보드 동작도 구현하거나 단순 버튼 묶음으로 표현. 기본 폼 label, 한국어 lang, 공통 focus-visible, 다수 reduced-motion 규칙은 이미 존재한다.

## D-03 — 보조 텍스트 대비가 기준에 못 미치는 색 조합

**심각도: Medium · 지정 색상 계산으로 확정**

- **근거:** `packages/ui-tokens/tokens.css:9`, `:16`; `apps/web/app/search/search.css:21`. 의미 있는 검색 결과 개수 등 일반 텍스트에 `#98A2B3`를 사용한다.
- **계산:** `#98A2B3` / `#FCFCFD` = **2.51:1**, 흰색 배경에서는 **2.58:1**. 일반 텍스트의 4.5:1에 미달하며 큰 글자 기준 3:1에도 못 미친다. `#6366F1` / 흰색은 **4.47:1**로 작은 일반 텍스트에 사용 시 경계 이하. 장식·비활성 요소는 별도 예외를 고려해야 한다. [WCAG 2.2 대비 기준](https://www.w3.org/TR/wcag/#contrast-minimum)
- **권장 조치:** 의미 있는 본문/보조정보의 토큰을 더 어둡게 조정하고 실제 배경별 계산. 장식 요소까지 모두 같은 기준 위반으로 계산하지는 않았다.

## D-04 — 기본 origin이 운영 도메인과 다르고 일부 공개 메타가 불완전함

**심각도: Low · 소스 확정, 현재 운영 origin 오설정은 없음**

- **근거:** `apps/web/lib/site.ts:6`, `.env.example:7`의 기본/예시는 `https://app.vibelab.link`. 운영 도메인은 `https://vibelab.link`이며 라이브 robots/sitemap은 올바른 운영 도메인을 가리켰다. 로컬 `.env.local`에는 SITE_ORIGIN이 없었다.
- `apps/web/app/page.tsx:22`, `about/page.tsx:13`에는 canonical이 없다. 라이브 `/about`의 OG 메타에는 이미지가 없었다. 전체 noindex가 실수로 남아 있는 것은 아니며 로그인/계정/검색의 noindex는 의도된 것으로 보인다.
- **권장 조치:** 운영 기본값·예시·필수 배포값 통일, origin의 http(s)/host 검증. 루트 metadataBase와 공개 페이지 canonical·OG image를 명시. 현재 올바른 운영 환경변수가 유지되는지도 배포 검증에 포함.

## D-05 — sitemap은 최신 120개까지만 수집함

**심각도: Low · 확정, 현재 실제 누락 규모는 미검증**

- **근거:** `apps/web/app/sitemap.ts:18`의 최대 5회 × `postService.ts:28`의 24개. 최신 페이지에 나오지 않는 작품 및 해당 작성자 프로필은 제외된다. lastModified는 생성 시각(`sitemap.ts:26`)이다.
- **확인:** 라이브 sitemap은 XML 200, 총 11개 URL이었다. 현재 작품 수가 120개를 넘었다는 증거는 없다.
- **권장 조치:** 규모 증가 시 전체 활성 공개 콘텐츠 대상으로 sitemap 분할/페이지네이션 적용. 실제 수정 시각 사용. 세션과 무관한 공개용 읽기로 생성하여 사용자별 차단·동의 상태가 검색엔진 목록에 영향을 주지 않도록 할 것.

## D-06 — 루트 장애 및 OAuth 실패의 사용자 안내가 불충분함

**심각도: Medium · 확정**

- **근거:** `apps/web/app/error.tsx:10`은 같은 세그먼트의 루트 layout 오류까지 잡는 `global-error.tsx`가 아니다. `layout.tsx:25`와 `lib/supabase/env.ts:9`에서 인증 초기화/환경변수 오류가 발생할 수 있지만 global-error 파일은 없다.
- `auth/callback/route.ts:56`과 `middleware.ts:25`는 `/login?error=oauth|config`로 이동하지만 `apps/web/app/(auth)/login/page.tsx:16`은 next만 읽는다. OAuth 실패 후 이유·재시도 안내가 없다.
- **권장 조치:** 루트 오류용 최소 fallback 및 운영 로그/알림 경로 마련. 로그인 오류 코드를 사용자 안전 메시지로 매핑. 오류 digest만으로 충분한 운영 관측이 있다고 단정하지 말 것. 환경변수 누락이 인증 우회로 이어진다는 증거는 없으며, 현재는 주로 서비스 불가로 실패한다.

## D-07 — Android assetlinks는 미완성이며 현재 서빙되지 않음

**심각도: Low · 확정 / Android 출시 시 필수**

- **근거:** `public/.well-known/assetlinks.json:8`에 `REPLACE_WITH_PLAY_APP_SIGNING_SHA256`; 라이브 해당 URL은 404. `apps/web/lib/site-content.ts:34`는 Android를 coming-soon으로 표시한다.
- **권장 조치:** Android App Links를 활성화할 때 실제 배포 인증서 지문과 패키지를 검증하고 Next가 서빙하는 위치/라우트로 제공. 현재 웹 출시 자체의 보안 Blocker로 볼 근거는 없다. Apple AASA의 빈 details(`app/.well-known/apple-app-site-association/route.ts:25`)는 명시적인 웹 유지 정책이며 미완성 placeholder와 다르다.

## D-08 — 배포·테스트 문서와 실제 동작이 어긋남

**심각도: Low · 확정**

- **근거:** `.github/workflows/deploy.yml:3`은 운영을 Cloudflare Pages라고 설명하지만 현재 라이브는 Vercel이다. `apps/web/tests/README.md:40`은 authed를 읽기 전용이라고 설명하지만 `tests/e2e/authed-mutations.spec.ts:50`은 실제 팔로우를 변경한다. 후속 테스트의 원복(`:92`)은 원래 대상 ID를 고정하지 않고 메이커 탐색을 다시 수행한다.
- **영향:** 문서만 믿고 기본 E2E를 운영 계정으로 실행하면 상태 변경이 발생할 수 있고 원복 대상도 달라질 수 있다. “finally가 있으므로 DB 상태 불변 보장”은 과한 설명이다. 이번 점검에서는 해당 테스트를 실행하지 않았다.
- **권장 조치:** 운영 배포 경로·rollback 문서 갱신. mutation 테스트는 별도 명령/명시적 opt-in·전용 계정·고정 테스트 fixture로 분리하고 서버 영속 상태와 원복 대상까지 검증. 현재 테스트에는 핵심 RLS/IDOR 부정 테스트가 없다.

## 출시 체크리스트 및 검증 결과

| 항목 | 상태 | 증거 / 남은 작업 |
|---|---|---|
| 코드 무수정·단일 결과물 | 완료 | 이 Markdown만 생성. 기존 작업 트리 변경은 보존 |
| 웹 TypeScript | 통과 | `./node_modules/.bin/tsc --noEmit --incremental false -p apps/web/tsconfig.json` exit 0 |
| core TypeScript | 통과 | 동일 옵션으로 `packages/core/tsconfig.json` exit 0 |
| Apple 스크립트 문법 | 통과 | `node --check scripts/apple-client-secret.mjs` exit 0. 실제 키로 실행하지 않음 |
| URL·JSON-LD·썸네일 방어 | 제한적 통과 | 메모리 내 순수 함수 검증: 리다이렉트 36건, 소유 URL 5건, 금지 스킴·script 종료 문자열 검사. 전수 보안 증명 아님 |
| 비밀키 패턴 | 발견 없음 | 현재 소스·도달 가능한 Git 이력·일부 공개 번들. 전체 배포 환경/모든 chunk/CI 로그는 미검증 |
| 운영 RLS·Storage·RPC·Edge | **미완료 / Blocker** | B-01의 권한 매트릭스 및 배포 증거 필요 |
| 개인정보 고지 | **수정 필요 / Blocker** | C-01 |
| 공개 홈·소개·약관·개인정보 | GET 200 | `/`, `/about`, `/terms`, `/privacy`. 가입·OAuth 성공까지 검증한 것은 아님 |
| 보호 페이지 비로그인 접근 | 확인 | `/settings`, `/submit`, `/admin` 요청이 각 next를 가진 로그인 URL로 이동. 사용자 A/B 권한 테스트와 구분 |
| robots / sitemap | 정상 응답 | text/plain / application/xml 200, 올바른 운영 origin. 전역 색인 차단 없음 |
| 기본 OG 이미지 | 정상 응답 | `/opengraph-image` 200 image/png. 픽셀 단위 시각 품질·한국어 글리프 렌더링은 미검증 |
| 일반 404·잘못된 ID | 부분 실패 | `/u/not-a-uuid` 404/noindex; 잘못된 작품 ID는 A-01 |
| 이전 법적 URL | 실패 | `/privacy.html`, `/account-deletion.html`, `/child-safety.html` 404. D-01 |
| Apple AASA | 확인 | 확장자 없는 URL에서 redirect 없이 JSON 200, 의도된 applinks details 빈 배열 |
| Android App Links | 미완성 | D-07. Android coming-soon 표시와 구분 |
| 기본 보안 헤더 | 확인 | HSTS/nosniff/frame 방어/Referrer/Permissions. 엄격한 script CSP는 없음 |
| 필수 환경변수 | 부분 통과 | URL/key 빈값·공백은 `env.ts:9` throw, 미들웨어 보호경로도 fail-closed. 전체 사이트의 우아한 설정 장애 처리는 D-06. URL 형식·키 권한 종류까지 시작 시 검증하지는 않음 |
| Vercel 리전 | 설정·일부 응답 확인 | `vercel.json:6` icn1. 홈 등 `x-vercel-id`의 icn1 확인. edge OG는 sin1 실행 표시도 관찰. DB 리전·전체 요청 지연·용량 검증은 별도 |
| 번들 분리 | 소스·일부 배포 확인 | Provider/Nav의 dynamic import가 초기 직접 참조에서 Supabase 분리에 기여. 로그인 페이지는 정적 import를 쓰므로 모든 페이지가 같은 절감 효과를 갖지는 않음. 마운트 즉시 import이므로 총 다운로드 제거와도 다름 |
| 캐시·개인화 | 관찰 범위 안전 | 공개 HTML의 private/no-store 확인. revalidate 숫자만으로 ISR 또는 사용자 데이터 공유 캐시가 존재한다고 단정하지 않음. 인증 사용자 CDN 분리 실험은 미실시 |
| 에러·로딩 | 부분 완료 | error/not-found 및 상세 loading 존재. 비동기 UI 실패·루트 실패·OAuth 오류 안내는 A-04/D-06 |
| a11y | 개선 필요 | 기본 label/lang/focus/reduced-motion 있음. 키보드 파일 선택·버튼 이름/상태·대비는 D-02/D-03. 실기기·전체 WCAG 검증은 미실시 |
| 미완성 TODO·목업 | 구분 완료 | 현재 Next 랜딩은 DB 작품을 사용. 일반 입력 placeholder는 결함 아님. Android fingerprint 미완성, 레거시 샘플·Unsplash 및 과거 문서는 현행 경로와 구분 |
| 계정 복구·OTP 재발송 | 보완 권고 | `login/LoginForm.tsx:27`, `signup/SignupForm.tsx:98` 이후에 비밀번호 재설정·OTP 재발송 경로 없음. 이메일 가입자 지원 경로와 운영 대응 확인 |
| 탈퇴·데이터 파기·백업 | 미검증 | UI와 Edge 호출은 존재. 실제 연쇄 삭제·고아 객체·백업 최대 잔존기간 증거 필요 |
| Apple/Google OAuth·쿠키 만료 | 미검증 | provider 설정, redirect allowlist, 만료 secret, 다른 탭/만료 상태는 실제 전용 계정으로 회귀 검증 필요 |
| 프로덕션 build / 브라우저 E2E | 미실행 | 단일 파일 생성 제한 준수. 타입 검사 통과를 배포 빌드·모든 기능 통과로 대체하지 않음 |
| 전체 의존성 취약점 검사 | 부분 확인 | Next 공식 패치 대조 완료. 전체 전이 의존성 advisory 감사 및 라이브 배포 SBOM 대조는 미실시 |

**출시 재판정 조건:** BL-1의 운영 권한 검증과 BL-2의 고지 수정/처리 실태 확인을 완료한 뒤, 전용 계정으로 가입·로그인·동의 거부/철회·작품/댓글 권한·탈퇴를 확인해야 한다. 특히 “웹 화면에서 버튼이 안 보임”, “코드 주석에 RLS라고 적힘”, “TypeScript 통과”만으로 보안 검증을 완료 처리하지 않는다.

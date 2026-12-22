# vibeLab 웹 프로덕션 점검 (codex)

## 요약

- **CRITICAL 0 / HIGH 4 / MEDIUM 22 / LOW 9** — 총 35건. 아래 이슈 ID 기준이며, 사실/법적 이슈 표의 재참조는 중복 집계하지 않았다.
- **출시 판정: NO-GO.**
- 점검일: 2026-12-22, Asia/Seoul.
- 기준: claudedocs/CODEX-REVIEW-PROMPT.md 및 요청 당시 실제 작업트리. 앱과 동등한 웹 서비스 출시라는 요구를 기준으로 평가했다.
- 주요 차단 사유: 동의 전 약관 열람 불가, 개인정보 고지·국외 이전 처리의 불완전성, 이미지 업로드 용량 계약 불일치, 기존 Apple 전용 회원의 웹 로그인 경로 부재.
- 확인된 타인 데이터 탈취, 관리자 권한 상승, service_role 키 유출, 실행 가능한 저장형 XSS는 발견하지 못했다. **이는 운영 DB의 RLS·Edge Function까지 안전하다는 판정은 아니다.**
- 코드·설정·테스트 파일은 변경하지 않았다. 작성 산출물은 이 문서 하나다.

## 범위와 검증 방법

apps/web의 작성된 TS/TSX/CSS 108개와 packages/core/src의 TS 16개를 읽었다. 여기에는 모든 페이지, OAuth 콜백, middleware, Supabase 클라이언트, 서버 액션, 컴포넌트, CSS, E2E 4개가 포함된다. 각 패키지 설정·잠금파일·설계 문서·기존 배포 workflow·루트 public 및 UI 토큰도 관련 근거로 대조했다. 생성된 next-env.d.ts, tsbuildinfo, 의존성 전체를 애플리케이션 소스 전수 범위에 포함하지는 않았다.

| 검증 | 결과 및 한계 |
| --- | --- |
| pnpm --filter @vibelab/web exec tsc --noEmit --incremental false | 종료 코드 0. 증분 캐시를 기록하지 않음 |
| pnpm --filter @vibelab/core exec tsc --noEmit --incremental false | 종료 코드 0 |
| pnpm audit --prod --json | 종료 코드 1. PostCSS 8.4.31 관련 moderate 2건, high 2건. 애플리케이션 위험도는 M-22에서 별도 판단 |
| 실제 TS를 메모리에서 변환하고 의존성을 mock한 실행 | 동의 리다이렉트의 쿠키 유실, 법적 페이지 리다이렉트, 입력 검증 누락, 파일 정리 오류, 사용자 신고의 무조치 종결 등을 재현. DB/Storage 네트워크 호출 없음 |
| 순수 함수 확인 | 썸네일 소유자·하위경로 거부, JSON-LD 이스케이프, 비 HTTP URL 거부 확인 |
| 색 대비 계산 | 실제 토큰의 sRGB 상대휘도로 계산. M-19 참조 |
| 시크릿 점검 | .env.local의 변수명·존재 여부만 확인하고 값은 기록하지 않음. 검토 소스에서 개인키·Supabase secret 키·service_role 값 할당 패턴 미발견. .env.local 및 tests/.auth는 gitignore 적용 확인 |
| App Store | Apple lookup API에서 ID 6841915325, 바이브랩, com.hoonjaepark.vibelab, 출시일 2026-12-11 확인. 다운로드 링크 HTTP 200 |
| 프로덕션 build / Playwright 실행 | **미실행.** 빌드·테스트 산출물 및 운영 데이터 변경을 피하기 위한 읽기 전용 제한. 기존 .next는 hot-update가 있는 개발 산출물이며 BUILD_ID가 없어 프로덕션 성공 증거로 사용할 수 없음 |

설치·잠금 버전은 Next 15.5.31, React/React DOM 19.3.1, Supabase JS 2.121.0, @supabase/ssr 0.5.2, TypeScript 5.9.3, Playwright 1.66.1이다. package.json의 최소 버전을 실제 설치 버전으로 오인하지 않았다.

시작·종료 시 파일 해시를 대조한 결과, 보고서 외 소스·설정·테스트는 동일했다. 생성 캐시 apps/web/tsconfig.tsbuildinfo만 차이가 있었고 최종 수정 시각은 15:46:01 KST였다. 감사의 타입 검사는 incremental=false로 수행했으며, 별도 next dev 프로세스가 실행 중인 공유 작업트리다. 캐시 작성 주체는 확인하지 못했으므로 이 변경을 임의로 되돌리지 않았다.

운영 Supabase 스키마·정책·트리거·RPC/Edge Function 구현, Vercel 설정, 비공개 계약 및 실제 이용자 데이터에는 접근하지 않았다. 관련 불확실성은 LOW의 “확인 필요”로 표시했다. 법적 항목은 코드와 공개 문서의 불일치·필수 고지 공백을 지적하며, 실제 이전 근거·계약·운영 사실까지 확정한 법률 판단은 아니다.

## CRITICAL

확정된 CRITICAL 이슈 없음.

## HIGH

### [H-01] 동의를 요구하면서 약관·개인정보 본문 접근을 막음

- **심각도: HIGH**
- **파일:라인:** apps/web/middleware.ts:47, apps/web/middleware.ts:53, apps/web/app/consent/ConsentForm.tsx:49, apps/web/app/(auth)/signup/SignupForm.tsx:166, apps/web/components/NavBar.tsx:38.
- **문제:** 미동의 로그인 사용자는 /terms와 /privacy까지 /consent로 리다이렉트된다. 두 동의 폼에는 약관 본문 링크가 없고, 동의 화면에서는 GNB도 숨긴다. /settings의 탈퇴 경로 역시 게이트에 막히고, 동의 화면에는 취소·로그아웃 경로가 없다. 내용을 읽거나 거부 후 이탈할 정상 경로 없이 동의를 요구한다.
- **근거:** 실제 middleware를 mock 인증 상태로 실행했을 때 /terms, /privacy 모두 307과 /consent 목적지를 반환했다. 익명 약관 열람 테스트만으로는 이 결함을 잡을 수 없다.
- **수정 방향:** /terms·/privacy와 필요한 철회·로그아웃 경로는 동의 게이트에서 제외한다. 각 체크박스 옆에 본문 링크를 제공하고, 동의 화면에도 취소·로그아웃을 제공한다. 미동의 계정으로 본문 열람→거부→재진입을 검증한다.

### [H-02] 개인정보 방침의 국외 이전 동의·고지와 웹 데이터 처리가 불완전함

- **심각도: HIGH**
- **파일:라인:** packages/core/src/legal.ts:52, packages/core/src/legal.ts:60, packages/core/src/legal.ts:68, packages/core/src/legal.ts:76, apps/web/app/consent/ConsentForm.tsx:61, apps/web/app/(auth)/signup/SignupForm.tsx:177, apps/web/lib/supabase/client.ts:11.
- **문제:** 방침 확인·동의만으로 국외 이전에 동의한 것으로 간주하지만 별도 동의 항목이 없다. 이전 시기·방법, 수령자 연락처, 보유기간, 구체적인 거부 절차도 빠져 있다. 인증 쿠키의 운영·거부, 파기 절차, 예외 보존의 항목·기간·근거가 구체적이지 않다. 마케팅 동의는 수집하지만 목적·기간·철회 경로가 명확하지 않다.
- **법적 근거:** 개인정보 보호법 제28조의8은 별도 동의 또는 해당 요건을 갖춘 다른 이전 근거를 요구한다. 계약 이행에 필요한 위탁·보관 예외를 적용해도 필요한 공개·통지가 있어야 한다. 제30조의 처리방침 기재 사항도 대조해야 한다. [2026-09-11 시행 개인정보 보호법](https://www.law.go.kr/LSW/lsPdfPrint.do?ancYnChk=0&efYd=20260911&joAllCheck=Y&lsiSeq=283839).
- **수정 방향:** 실제 수탁자·리전·SMTP·웹 호스팅·보존 정책을 확인하고 적법 근거별로 문서를 확정한다. 동의가 근거라면 별도로 받고 이력을 남긴다. 쿠키, 파기, 보존 예외, 선택 동의 철회 안내를 실제 구현에 맞춘다. Vercel 도입 시 해당 처리도 반영한다.

### [H-03] 8MB 이미지 안내와 Server Action 기본 1MB 제한이 충돌함

- **심각도: HIGH**
- **파일:라인:** apps/web/next.config.ts:3, apps/web/app/(write)/submit/SubmitForm.tsx:65, apps/web/app/(write)/submit/SubmitForm.tsx:160, apps/web/app/(write)/upload-action.ts:12, packages/core/src/uploadService.ts:8, apps/web/lib/imageResize.ts:20.
- **문제:** UI와 core는 8MB를 허용하지만 서버 액션 bodySizeLimit 설정이 없어 기본 1MB가 적용된다. 1600px·JPEG 품질 0.8 변환은 결과 바이트 수가 1MB 이하임을 보장하지 않는다. 큰 결과는 업로드 액션에 도달하기 전에 거절되어 작품 등록이 실패한다. multipart 오버헤드도 한도에 포함된다.
- **근거:** 설치된 Next의 action-handler.js:529에서 기본 1MB 확인. [Next Server Actions 설정](https://nextjs.org/docs/app/api-reference/config/next-config-js/serverActions).
- **수정 방향:** 배포 플랫폼의 요청 크기 제한까지 포함해 하나의 업로드 계약을 정한다. 결과 blob의 바이트 수를 제한하도록 재압축하거나, 허용 크기에 맞는 업로드 경로·서명 업로드를 사용한다. 원본 한도와 전송 한도를 구분하고 경계 크기 이미지를 프로덕션 런타임에서 검증한다.

### [H-04] 기존 Apple 전용 회원이 웹을 동등하게 사용할 인증 경로가 없음

- **심각도: HIGH**
- **파일:라인:** apps/web/app/(auth)/login/page.tsx:26, apps/web/app/(auth)/GoogleButton.tsx:16, apps/web/app/(auth)/login/LoginForm.tsx:18, apps/web/app/(account)/settings/SettingsView.tsx:8, docs/01-plan/features/web-auth.plan.md:29.
- **문제:** 웹 로그인은 Google과 이메일/비밀번호뿐이다. Apple만 연결했고 비밀번호를 설정하지 않은 기존 회원, 특히 비공개 릴레이 이메일 사용자는 자신의 계정으로 로그인할 제공 경로가 없다. 비밀번호 복구·설정 경로도 없다. 설정에는 Apple provider 표시가 있어 계정 종류는 인식하지만 인증은 지원하지 않는다. “앱과 완전 동등” 출시 기준을 충족하지 못한다.
- **수정 방향:** 웹 Sign in with Apple을 동일 사용자 ID로 연결하거나, 기존 계정을 보존하는 검증된 계정 연결·비밀번호 설정 경로를 제공한다. 별도 신규 계정 생성으로 대체하지 않는다. Apple 릴레이 계정과 이메일 비밀번호 분실 계정의 접근 복구를 검증한다.

## MEDIUM

### [M-01] 동의 리다이렉트 응답에서 갱신된 세션 쿠키가 사라짐

- **심각도: MEDIUM**
- **파일:라인:** apps/web/middleware.ts:12, apps/web/middleware.ts:32, apps/web/middleware.ts:57, apps/web/middleware.ts:63.
- **문제:** getUser가 갱신한 쿠키는 최초 response에 기록하지만, 동의 필요·조회 실패 시 새 NextResponse.redirect를 반환하면서 쿠키를 복사하지 않는다. 갱신 직후 브라우저에 오래된 세션이 남아 재갱신·세션 불일치를 일으킬 수 있다.
- **근거:** 동일한 mock 갱신에서 정상 응답은 Set-Cookie를 보존했고 307 응답은 보존하지 않았다. 일반 응답에 request.cookies.set이 없다는 이유만으로 별도 결함을 단정하지 않았다. 설치된 Next 15.5.31은 middleware 쿠키를 요청 저장소에 병합하는 구현을 갖는다.
- **수정 방향:** 리다이렉트 응답에도 갱신 쿠키를 전달한다. 만료 직전 세션과 동의 RPC 실패 경로를 검증한다. [Supabase SSR 응답 보존 지침](https://supabase.com/docs/guides/auth/server-side/creating-a-client?framework=nextjs&package-manager=npm&queryGroups=framework&queryGroups=package-manager).

### [M-02] 프로필 아바타가 임의 외부 URL을 허용해 열람자 추적 경로가 됨

- **심각도: MEDIUM**
- **파일:라인:** packages/core/src/profileService.ts:164, packages/core/src/mappers.ts:25, packages/core/src/followService.ts:41, packages/core/src/notificationService.ts:53, packages/core/src/moderationService.ts:104, apps/web/app/u/[id]/FollowListView.tsx:55.
- **문제:** updateProfileAction의 avatarUrl은 소유권·출처 검사 없이 DB patch로 전달된다. http(s)만 통과시키는 safeUrl도 외부 추적 이미지를 막지 않는다. 팔로우·알림·차단 목록의 이미지 매핑은 그 스킴 검사도 거치지 않는다. 허용된 URL이 저장되면 아바타를 보는 브라우저가 외부 호스트에 요청한다.
- **근거:** mock 실행에서 외부 아바타 URL이 그대로 update patch에 포함됐다. DB의 별도 CHECK 존재는 미확인이다. 이를 서버 SSRF나 img의 javascript: 실행 취약점으로 분류하지 않는다.
- **수정 방향:** 새 아바타는 본인 업로드 경로만 허용한다. OAuth 제공 아바타는 검증된 허용 출처 또는 자체 저장 경로로 처리하고, 모든 이미지 mapper에 일관된 정책을 적용한다.

### [M-03] 서버 입력 검증이 생성·수정·프로필 간 일관되지 않음

- **심각도: MEDIUM**
- **파일:라인:** packages/core/src/postService.ts:91, packages/core/src/postService.ts:149, packages/core/src/profileService.ts:152, apps/web/app/(account)/actions.ts:17, apps/web/app/(write)/actions.ts:63.
- **문제:** 작품 생성은 설명 길이를 검사하지만 수정은 검사하지 않는다. 프로필 수정은 빈 닉네임·길이 초과 소개도 그대로 전달한다. PostInput의 type, ID, boolean 등은 TypeScript 선언에 의존하며 런타임 스키마가 없다. DB 제약이 막더라도 API 계약·오류 처리가 일관되지 않다.
- **근거:** 설명 2001자를 생성에서는 거부했지만 수정에서는 update에 전달했다. 빈 닉네임과 소개 161자도 프로필 update에 전달됐다.
- **수정 방향:** 서버 경계에서 타입·필수값·UUID·enum·trim 이후 길이를 검증하고 생성·수정에 같은 스키마와 LIMITS를 사용한다. DB 제약은 별도의 최종 방어로 유지한다.

### [M-04] 업로드 파일의 수명 관리가 기존 파일 삭제와 고아 파일을 유발함

- **심각도: MEDIUM**
- **파일:라인:** apps/web/app/(write)/actions.ts:53, packages/core/src/postService.ts:166, packages/core/src/uploadService.ts:88, apps/web/app/(write)/submit/SubmitForm.tsx:83, apps/web/app/(account)/settings/profile/EditProfileForm.tsx:54.
- **문제:** 등록 실패 시 input.img를 “방금 올린 파일”로 가정하고 삭제한다. 실제로는 이미 다른 작품·아바타에서 참조 중인 본인 파일도 전달할 수 있다. 소유 확인은 이 참조 무결성을 보장하지 않는다. 반대로 수정 실패·업로드 후 이탈·아바타 교체에는 충분한 정리가 없어 공개 고아 파일이 남는다. Storage.remove의 반환 error도 확인하지 않는다.
- **근거:** 빈 제목으로 createPostAction을 실패시키고 기존 본인 URL을 전달한 mock에서 Storage.remove 1회 발생. 타인 파일 삭제는 소유권 검사로 막혔다.
- **수정 방향:** 업로드별 임시 상태와 확정 연결을 관리한다. 요청이 실제 생성한 미참조 파일만 롤백 정리하고, 교체 파일은 다른 참조가 없는지 확인 후 삭제한다. 고아 파일 정리·오류 관측을 운영 절차에 포함한다.

### [M-05] 관리자 “숨김 처리”가 사용자 신고를 실제 제재 없이 종결함

- **심각도: MEDIUM**
- **파일:라인:** packages/core/src/adminService.ts:110, packages/core/src/adminService.ts:121, apps/web/app/admin/AdminConsole.tsx:87, apps/web/app/admin/AdminConsole.tsx:111, apps/web/app/admin/page.tsx:27.
- **문제:** user 신고는 콘텐츠 숨김·이용 제한 없이 reports.status만 resolved로 변경한다. UI는 동일하게 “숨김 처리”라고 표시한다. 신고 사유만 보여주고 대상 콘텐츠·사용자 링크가 없어 판단 근거를 열람하기 어렵다. 신고 조회 실패도 빈 배열로 바뀌어 “처리 대기 없음”으로 표시된다.
- **근거:** user 유형 resolveReport의 mock 실행은 reports 업데이트 1건뿐이었다. 관리자 인증 우회가 아니라 모더레이션 결과의 의미·운영 결함이다.
- **수정 방향:** 대상 유형별 실제 조치와 라벨을 일치시키고 대상 상세·처리 사유·감사기록을 제공한다. 신고 조회 실패를 빈 목록과 구분한다. 대상 조치와 신고 상태 변경은 원자적 RPC 등으로 묶고, 서버에서 신고 ID로 대상을 재조회한다.

### [M-06] 서버 재검증 후에도 피드·상호작용의 이전 state가 유지됨

- **심각도: MEDIUM**
- **파일:라인:** apps/web/components/Feed.tsx:20, apps/web/app/post/[id]/PostActions.tsx:22, apps/web/app/post/[id]/CommentList.tsx:29, apps/web/app/u/[id]/FollowButton.tsx:19.
- **문제:** 서버 props를 useState 초기값으로만 사용한다. router.refresh·revalidatePath가 새 데이터를 전달해도 같은 컴포넌트 인스턴스의 피드·좋아요·저장·팔로우 state는 자동 갱신되지 않는다. 삭제·차단 콘텐츠가 남거나 계정 전환 후 상태가 맞지 않을 수 있다.
- **수정 방향:** 사용자·목록 정체성 변경에 따른 재마운트 또는 명시적 서버 상태 병합을 설계한다. 단순 effect 덮어쓰기로 진행 중 낙관적 변경을 지우지 않도록 하고, 뒤로가기·계정 전환·차단 후 새 서버 props 반영을 검증한다.

### [M-07] 검색 응답 순서가 뒤바뀌면 현재 검색어와 다른 결과를 표시함

- **심각도: MEDIUM**
- **파일:라인:** apps/web/app/search/SearchBox.tsx:16, apps/web/app/search/SearchBox.tsx:24.
- **문제:** debounce는 아직 시작되지 않은 호출만 취소한다. 이미 전송된 검색의 응답을 구분하지 않아 A→B 입력 후 A 응답이 늦게 오면 B 입력란 아래 A 결과가 표시된다. 입력을 비운 뒤에도 이전 응답이 결과를 다시 채울 수 있다.
- **수정 방향:** 요청 sequence 또는 현재 검색어와 응답의 일치 여부를 검사한다. 입력 초기화·unmount 시 예약 작업을 정리하고 loading도 최신 요청 기준으로 관리한다.

### [M-08] 전송 오류에서 목록 오류 안내가 없고 설정·차단 버튼이 잠길 수 있음

- **심각도: MEDIUM**
- **파일:라인:** apps/web/components/Feed.tsx:31, apps/web/app/explore/ExploreTabs.tsx:32, apps/web/app/search/SearchBox.tsx:24, apps/web/app/(account)/settings/SettingsView.tsx:31, apps/web/app/(account)/settings/blocked/BlockedList.tsx:32.
- **문제:** 서버 액션은 반환값 외에 네트워크 실패 등으로 reject할 수 있다. 읽기 UI는 finally만 있고 catch·재시도 UI가 없다. 설정 토글과 차단 해제는 reject 시 pending/busy 초기화 지점에 도달하지 못한다. 이벤트·effect의 비동기 예외를 페이지 error.tsx가 모두 처리하지는 않는다.
- **수정 방향:** 사용자에게 오류·재시도 경로를 제공하고 pending 해제는 finally에서 보장한다. 낙관적 상태를 롤백하고, 실패를 빈 결과·랭킹 미산출과 구분한다.

### [M-09] 최신 50개만 표시하면서 보지 못한 모든 알림을 읽음 처리함

- **심각도: MEDIUM**
- **파일:라인:** packages/core/src/notificationService.ts:7, packages/core/src/notificationService.ts:76, packages/core/src/notificationService.ts:102, apps/web/app/(account)/activity/NotificationList.tsx:59.
- **문제:** 목록은 50개 제한이며 다음 페이지가 없다. 마운트 직후 전체 미읽음 알림을 업데이트하므로 51번째 이후와 목록 조회 후 도착한 알림까지 읽음 처리된다. 현재 UI의 read 상태는 갱신하지 않아 점은 남을 수도 있다.
- **수정 방향:** 노출된 ID 또는 확정된 조회 시각까지만 읽음 처리하고 페이지네이션을 제공한다. 서버 결과에 맞춰 화면·배지를 갱신한다.

### [M-10] 공개 탐색과 여러 목록이 제한 개수 이후 콘텐츠를 숨김

- **심각도: MEDIUM**
- **파일:라인:** apps/web/app/explore/page.tsx:18, apps/web/app/explore/ExploreTabs.tsx:20, packages/core/src/postService.ts:288, packages/core/src/postService.ts:304, packages/core/src/commentService.ts:17, packages/core/src/followService.ts:36, packages/core/src/moderationService.ts:98, packages/core/src/profileService.ts:57, apps/web/app/u/[id]/page.tsx:78.
- **문제:** 탐색은 첫 24개만 받고 커서를 버린다. 비로그인 홈도 전체 피드 대신 쇼케이스라 오래된 작품을 순차 탐색할 경로가 없다. 저장·프로필·댓글·팔로우는 200개 등에서 종료되고 더보기·잘림 안내가 없다. 팔로잉 대상도 500개까지만 사용한다. 차단 목록은 명시 LIMIT조차 없어 서버 기본 행 제한에 의존한다. 프로필 작품 수는 잘린 배열 길이이며, 프로필 조회 실패 폴백의 팔로워 수는 실제 0과 구분되지 않는다.
- **수정 방향:** 목록별 커서·더보기와 별도 count를 제공한다. 팔로잉 피드는 긴 ID 목록을 URL에 넣기보다 DB join/RPC로 조회한다. 차단 목록도 순회·해제 가능한 페이지네이션을 제공하고 조회 불능 통계를 0으로 표시하지 않는다.

### [M-11] 잘못된 작품·사용자 ID가 404 대신 DB 오류 경로로 진입함

- **심각도: MEDIUM**
- **파일:라인:** apps/web/app/post/[id]/page.tsx:24, packages/core/src/postService.ts:359, apps/web/app/u/[id]/page.tsx:20, packages/core/src/profileService.ts:46, apps/web/app/u/[id]/FollowListView.tsx:21.
- **문제:** 동적 경로의 ID를 검증하지 않고 UUID 비교 쿼리에 전달한다. UUID 컬럼에 비 UUID 값이 들어가면 오류를 throw하므로 “주소가 올바르지 않다”는 404 설명과 달리 오류 바운더리/서버 오류가 된다. generateMetadata에도 같은 경로가 있다.
- **수정 방향:** 조회 전 ID 형식을 검증하고 잘못된 형식은 notFound로 처리한다. 정상 UUID의 DB 장애는 별도 오류로 유지한다. /post/not-a-uuid, /u/not-a-uuid, 존재하지 않는 정상 UUID를 구분해 검증한다.

### [M-12] Next 앱에 OG 대체 이미지·robots·아이콘 배포 자산이 없음

- **심각도: MEDIUM**
- **파일:라인:** apps/web/lib/site.ts:10, apps/web/app/post/[id]/page.tsx:28, apps/web/app/u/[id]/page.tsx:24, apps/web/app/layout.tsx:18, public/robots.txt:8.
- **문제:** FALLBACK_OG는 /assets/og-banner.jpg를 가리키지만 apps/web/public은 비어 있다. 루트 public의 이미지·robots·favicon은 별도 Next 앱에 자동으로 제공되지 않는다. apps/web에도 robots.ts·아이콘 파일이 없다. 썸네일 없는 콘텐츠의 공유 이미지가 깨지고, 루트 robots를 그대로 복사해도 Sitemap은 다른 origin을 가리킨다.
- **수정 방향:** Next 앱의 public 또는 metadata route에 필요한 자산을 제공한다. 실제 origin 기준 robots·canonical·홈 OG/Twitter 기본값과 /health의 noindex를 정한다. 프로덕션에서 URL별 상태·MIME·이미지 크기를 확인한다.

### [M-13] 사이트맵에서 120개를 넘는 작품과 그 작성자가 사라짐

- **심각도: MEDIUM**
- **파일:라인:** apps/web/app/sitemap.ts:13, apps/web/app/sitemap.ts:18, apps/web/app/sitemap.ts:35, packages/core/src/postService.ts:28.
- **문제:** 24개씩 5페이지, 최대 120개만 사이트맵에 포함한다. 신규 작품이 늘면 기존 공개 작품·메이커 URL이 목록에서 밀려난다. 쿠키 기반 클라이언트도 사용하므로 공개 사이트맵이 사용자 세션·개인화 정책과 불필요하게 결합된다.
- **수정 방향:** 세션 독립 공개 데이터 경로로 전체 active 콘텐츠를 수집하고 규모에 맞게 사이트맵을 분할한다. 숨김·삭제 제외, 안정적인 페이지 경계, 업데이트 시각을 검증한다.

### [M-14] ISR 주석과 달리 공개 페이지도 요청별 렌더링에 의존함

- **심각도: MEDIUM**
- **파일:라인:** apps/web/app/layout.tsx:25, apps/web/lib/supabase/server.ts:13, apps/web/app/page.tsx:20, apps/web/app/post/[id]/page.tsx:17, apps/web/app/post/[id]/page.tsx:61, packages/core/src/postService.ts:259, apps/web/components/home/HeroShowcase.tsx:36.
- **문제:** 루트에서 cookies 기반 클라이언트를 생성해 공개 경로까지 동적 렌더링된다. revalidate=60 주석만으로 공유 ISR이 성립하지 않는다. middleware·layout·페이지·viewer helper에 getUser 호출 지점도 반복된다. 모든 주요 이미지가 원본 img이며 히어로는 최대 24개 작품을 세 열에 두 번씩 배치한다. 고정 크기 미디어 영역은 있으므로 이미지 치수 누락만으로 CLS를 단정하지 않는다.
- **수정 방향:** 공개 데이터의 안전한 캐시와 사용자 오버레이를 분리하고 요청 범위 인증 조회를 공유한다. 사용자 결과를 공유 캐시에 넣지 않는다. 반응형 이미지·실제 필요한 히어로 수를 적용하고 production LCP/전송량/쿼리 수를 측정한다. [Next 15 cookies와 동적 렌더링](https://nextjs.org/docs/15/app/api-reference/functions/cookies).

### [M-15] 인증 팔로우 E2E가 작성자 대신 내 프로필을 선택해 skip될 수 있음

- **심각도: MEDIUM**
- **파일:라인:** apps/web/tests/e2e/authed-mutations.spec.ts:26, apps/web/tests/e2e/authed-mutations.spec.ts:43, apps/web/tests/e2e/authed-mutations.spec.ts:73, apps/web/components/NavBar.tsx:80.
- **문제:** 로그인 화면에서 첫 a[href^="/u/"]는 게시물 작성자보다 먼저 나오는 GNB의 “내 프로필”이다. helper는 본인 프로필로 이동해 팔로우 버튼을 찾지 못하고 반복 끝에 skip한다. 정상적인 데스크톱 로그인 DOM에서도 두 mutation 테스트가 실검증 없이 빠질 수 있다. 피드 반영 테스트도 대상 작품의 존재 대신 heading·오류 미표시만 검사한다.
- **수정 방향:** 게시물 article 안 작성자 링크를 특정하고 대상 ID·URL을 저장한다. 필수 픽스처 미발견은 CI에서 실패시키며, 서버 성공 후 reload하여 실제 팔로우 상태와 해당 작성자 작품을 확인한다.

### [M-16] “읽기 전용·원복 보장”이라는 E2E 설명이 실제 부작용과 다름

- **심각도: MEDIUM**
- **파일:라인:** apps/web/tests/README.md:40, apps/web/tests/e2e/authed-readonly.spec.ts:56, apps/web/app/(account)/activity/NotificationList.tsx:61, apps/web/tests/e2e/authed-mutations.spec.ts:54, apps/web/tests/e2e/authed-mutations.spec.ts:92.
- **문제:** readonly 테스트의 /activity 진입은 알림 read_at을 변경한다. 팔로우 원복은 원래 대상 URL을 저장하지 않고 다시 홈에서 대상을 찾으므로 피드 변경 시 다른 사용자를 언팔할 수 있다. 원상태 복귀만으로 팔로우 생성 시각·알림 같은 부작용까지 되돌아간다고 보장할 수 없다.
- **수정 방향:** 전용 계정·격리 DB 픽스처를 사용하고 상태 변경 스위트를 명시적으로 분리한다. 원래 대상 ID와 초기 상태를 저장하고 서버 응답·영속 상태를 확인한다. 문서의 “운영 데이터 불변” 표현을 실제 보장 범위로 수정한다.

### [M-17] Next 프로덕션 배포와 필수 검증을 재현할 저장소 파이프라인이 미완성임

- **심각도: MEDIUM**
- **파일:라인:** package.json:8, apps/web/package.json:8, .github/workflows/deploy.yml:9, .github/workflows/deploy.yml:35, apps/web/playwright.config.ts:54, apps/web/.env.example:3, apps/web/lib/site.ts:5.
- **문제:** 루트 build와 유일한 workflow는 기존 Vite 정적 사이트 대상이다. Next E2E도 next dev와 기존 localhost:3000을 사용한다. 새 Next 프로덕션 빌드·start·핵심 쓰기·OAuth·세션 만료·인가 거부·접근성 회귀를 보장하는 CI가 없다. 감사 시 apps/·packages/·pnpm-lock.yaml·workspace 설정은 모두 untracked여서 현재 Git checkout 기반 배포에 포함되지 않는다. SITE_ORIGIN도 env 예시에 없다.
- **수정 방향:** 새 앱과 잠금파일을 포함한 리뷰 가능한 배포 커밋을 만들고 Vercel root/build/install 설정 및 Node·pnpm 버전을 고정한다. 타입 검사→production build→격리 환경 start/E2E를 필수화한다. 실제 도메인·OAuth 허용 URL·Origin 검증·환경변수·롤백을 배포 환경에서 확인한다. **현재 빌드 실패를 확인했다는 뜻이 아니라 성공 근거가 부족하다는 판정이다.**

### [M-18] 키보드와 보조기술로 조작하기 어려운 컨트롤이 있음

- **심각도: MEDIUM**
- **파일:라인:** apps/web/app/(account)/settings/profile/EditProfileForm.tsx:109, apps/web/app/(account)/settings/SettingsView.tsx:79, apps/web/app/post/[id]/PostMenu.tsx:64, apps/web/app/post/[id]/PostActions.tsx:73, apps/web/app/explore/ExploreTabs.tsx:45, apps/web/components/home/FeedTabs.tsx:21.
- **문제:** 프로필 사진 변경은 display:none input을 감싼 label뿐이라 키보드 탭으로 접근할 수 없다. 알림 스위치에는 checked/pressed 상태가 없고, 작품 메뉴·좋아요의 기호만으로 기능 이름이 명확하지 않다. tab/menu 역할을 선언했지만 대응 패널 연결·방향키·포커스 이동·Escape 처리가 없다.
- **수정 방향:** 사진 변경을 실제 버튼과 접근 가능한 input으로 제공한다. 컨트롤 이름·상태를 명시하고 tabs/menu 패턴을 완성하거나 실제 동작에 맞는 단순 링크·버튼 의미를 사용한다. 키보드만으로 업로드·신고·설정·탐색을 검증한다.

### [M-19] 작은 텍스트와 일부 버튼 색 대비가 WCAG AA 기준에 미달함

- **심각도: MEDIUM**
- **파일:라인:** packages/ui-tokens/tokens.css:16, packages/ui-tokens/tokens.css:19, packages/ui-tokens/tokens.css:23, apps/web/app/(auth)/auth.css:141, apps/web/app/(auth)/auth.css:146, apps/web/components/home/hero.css:175, apps/web/app/(account)/settings/settings.css:134.
- **문제:** 계산상 faint #98A2B3/흰색은 2.58:1, 배경 #FCFCFD에는 2.51:1이다. 오류색 #E5484D/흰색은 3.91:1, accent #6366F1/흰색은 4.47:1로 일반 크기 텍스트의 4.5:1에 못 미친다. 힌트·날짜·오류·작은 버튼에서 실제 사용한다.
- **수정 방향:** 텍스트와 배경 조합별 토큰을 조정하고 computed style 기준으로 다시 측정한다. 로고·비활성 장식에 대한 예외를 일반 텍스트에 적용하지 않는다. [WCAG 2.2 대비 기준](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html).

### [M-20] 랭킹·알림·신고에 대한 설명이 실제 웹 기능과 맞지 않음

- **심각도: MEDIUM**
- **파일:라인:** apps/web/lib/site-content.ts:53, apps/web/lib/site-content.ts:72, apps/web/app/explore/ExploreTabs.tsx:30, packages/core/src/postService.ts:377, packages/core/src/notificationService.ts:3, apps/web/app/(account)/activity/page.tsx:20, packages/core/src/legal.ts:33, apps/web/app/post/[id]/CommentList.tsx:86, apps/web/app/u/[id]/page.tsx:88.
- **문제:** 랭킹은 테이블 스냅샷을 조회하고 한 번 읽은 탭을 계속 cache한다. 구독·폴링·갱신 시간 표시는 없다. 알림 서비스 주석은 푸시를 폴링으로 대체한다고 하지만 실제 웹은 활동 페이지 조회뿐이다. 약관은 댓글·프로필에서도 신고할 수 있다고 안내하지만 해당 UI에는 신고 진입점이 없다. “최신 가중치” 계산 공식·랭킹 갱신 주기와 위반 신고 24시간 대응 약속의 실제 운영 이행은 저장소 밖이라 확인하지 못했다.
- **수정 방향:** 실제 갱신 주기·알림 지원 범위를 문구로 명시하거나 서버 갱신과 클라이언트 반영을 구현한다. 댓글·프로필 신고 진입점을 보완하고 신고 대응 약속을 실제 운영 절차와 맞춘다. “모든 기능을 웹과 앱 어디서나 그대로” 표현도 H-04와 신고 기능 차이를 반영해 조정한다.

### [M-21] App Store 배지를 공식 자산 대신 SVG·텍스트로 재제작함

- **심각도: MEDIUM**
- **파일:라인:** apps/web/components/home/StoreBadges.tsx:11, apps/web/components/home/StoreBadges.tsx:52, apps/web/components/home/store-badges.css:7.
- **문제:** Apple 로고 path와 자체 폰트·간격·테두리로 배지를 재조합한다. Apple 지침은 제공된 배지 artwork 사용과 비변형을 요구한다. 출시 자체는 확인되었으므로 허위 출시 이슈와는 구분한다.
- **수정 방향:** 공식 배지 파일과 사용 조건에 맞는 크기·여백을 적용한다. Google Play 출시 예정 표현도 Google 자산 사용 조건을 검토한다. [Apple 마케팅·배지 지침](https://developer.apple.com/app-store/marketing/guidelines/).

### [M-22] 잠금된 PostCSS에 알려진 보안 권고 4건이 있음

- **심각도: MEDIUM**
- **파일:라인:** pnpm-lock.yaml:896, pnpm-lock.yaml:1645, apps/web/package.json:23.
- **문제:** 실제 Next 15.5.31의 전이 의존성은 PostCSS 8.4.31이다. pnpm production audit은 아래 4건을 보고했다. 사용자 CSS를 서버에서 처리하는 애플리케이션 경로는 발견하지 못했으므로 원격 파일 유출·XSS가 이 서비스에서 재현됐다고 주장하지 않는다. 알려진 취약 버전 포함은 확정이다.
- **수정 방향:** Next 호환 업데이트 또는 검토된 제한적 override로 해당 권고를 모두 해소하는 PostCSS 버전을 적용한다. 이번 조회 기준 마지막 권고의 수정 버전은 8.5.23이다. 빌드·CSS·소스맵 회귀를 확인하고 audit을 재실행한다.

| 권고 | 레지스트리 심각도 | 수정 버전 |
| --- | --- | --- |
| [GHSA-qx2v-qp2m-jg93](https://github.com/advisories/GHSA-qx2v-qp2m-jg93) | moderate | 8.5.10 이상 |
| [GHSA-6g55-p6wh-862q](https://github.com/advisories/GHSA-6g55-p6wh-862q) | high | 8.5.12 이상 |
| [GHSA-fxqj-rqcc-2cmp](https://github.com/advisories/GHSA-fxqj-rqcc-2cmp) | moderate | 8.5.23 이상 |
| [GHSA-r28c-9q8g-f849](https://github.com/advisories/GHSA-r28c-9q8g-f849) | high | 8.5.18 이상 |

## LOW

### [L-01] 인가·차단·숨김·동의의 최종 방어가 외부 DB/Edge 구현에 의존함 — 확인 필요

- **심각도: LOW**
- **파일:라인:** packages/core/src/postService.ts:162, packages/core/src/postService.ts:177, packages/core/src/postService.ts:236, packages/core/src/commentService.ts:13, packages/core/src/adminService.ts:55, apps/web/app/(write)/actions.ts:37, packages/core/src/authService.ts:53.
- **문제:** 작품 수정·작품/댓글 삭제는 ID만 필터링하며 소유권을 RLS에 맡긴다. 삭제는 0행 처리도 성공으로 취급한다. 댓글 읽기는 status·차단 필터가 없고 피드 차단 역시 DB에 의존한다. 동의 검사는 middleware에 있으나 쓰기 guard 자체는 getUser뿐이다. 관리자 판단은 admin-api의 성공 HTTP 응답에 의존한다. 관련 정책·함수 구현이 이 저장소에는 없다.
- **수정 방향:** 정책·함수 버전과 검사 증거를 배포 단위에 연결한다. 본인/타인/관리자/미동의/차단 계정 및 hidden 댓글에 대한 허용·거부를 격리 DB에서 확인한다. 코드에서도 의도한 소유 조건·영향 행 수를 확인하되 관리자 예외를 보존한다. **RLS 의존 자체를 취약점이나 IDOR 성공으로 단정하지 않는다.**

### [L-02] Next 배포에서 보안 응답 헤더가 유지되는지 확인할 근거가 없음 — 확인 필요

- **심각도: LOW**
- **파일:라인:** apps/web/next.config.ts:3, public/_headers:13.
- **문제:** 기존 Cloudflare용 _headers는 루트 public에 있고 Next 설정에는 headers가 없다. CSP/frame-ancestors, MIME sniff 방지 등 최종 헤더를 별도 Vercel/CDN에서 넣는지는 미확인이다.
- **수정 방향:** 실제 배포 응답의 헤더를 확인한다. Next의 스크립트·스타일·OAuth·이미지 요구에 맞춰 CSP를 단계적으로 적용하고 frame-ancestors·nosniff 등을 배포 환경에서 관리한다. [CSP 방어 범위](https://developer.chrome.com/docs/privacy-security/csp).

### [L-03] DB 스키마 타입이 없어 이중 캐스팅이 조회 계약 변화를 숨김

- **심각도: LOW**
- **파일:라인:** packages/core/src/postService.ts:69, packages/core/src/profileService.ts:51, packages/core/src/followService.ts:38, packages/core/src/adminService.ts:64, apps/web/lib/supabase/server.ts:15.
- **문제:** SupabaseClient에 생성된 Database 타입이 없고 조인 결과를 as unknown as로 반복 확정한다. admin-api 응답도 검증 없이 T로 캐스팅한다. 타입 검사는 통과해도 필드 누락·관계 변경·응답 모양 오류가 런타임까지 이동한다. 명시적 any 남용은 검토 소스에서 발견하지 못했다.
- **수정 방향:** 실제 스키마에서 타입을 생성해 client에 연결하고 RPC/Edge 응답은 좁은 런타임 검증을 둔다. 중복된 unblockAction·LIMITS와 사용되지 않는 unreadCount/admin 조회 helper도 정리해 계약을 단일화한다.

### [L-04] 관리자 날짜가 서버와 브라우저 시간대에 따라 달라질 수 있음

- **심각도: LOW**
- **파일:라인:** apps/web/app/admin/AdminConsole.tsx:84.
- **문제:** Client Component도 초기 SSR을 받는데 toLocaleDateString('ko-KR')에는 timeZone이 없다. UTC 서버와 한국 브라우저에서 자정 경계의 날짜가 달라져 hydration 불일치가 발생할 수 있다.
- **수정 방향:** 고정 시간대를 명시하거나 최초 서버/클라이언트 출력은 동일하게 유지하고 마운트 후 사용자 시간대로 전환한다.

### [L-05] 태그 저장과 검색의 정규화가 달라 일부 태그를 찾지 못함

- **심각도: LOW**
- **파일:라인:** packages/core/src/validation.ts:27, packages/core/src/postService.ts:416.
- **문제:** 저장은 점·하이픈·기타 문자를 유지하지만 검색 tagClause는 영문·숫자·한글 음절 외 문자를 제거한다. next.js는 nextjs, react-native는 reactnative로 검색되어 태그에만 해당 문자열이 있는 작품을 놓친다.
- **근거:** 실제 search 함수의 mock 쿼리에서 next.js 입력이 tags.cs.{nextjs}로 변환됨.
- **수정 방향:** 저장·검색의 태그 규칙을 일치시키고 PostgREST 배열 값에 맞게 escaping한다. 보안 필터를 단순 제거하지 말고 구두점·유니코드 태그 회귀를 확인한다.

### [L-06] 이미지 헤더 확인을 완전한 이미지·메모리 안전성 검증으로 볼 수 없음

- **심각도: LOW**
- **파일:라인:** packages/core/src/uploadService.ts:14, packages/core/src/uploadService.ts:49, apps/web/lib/imageResize.ts:6, apps/web/lib/imageResize.ts:15, apps/web/app/(write)/submit/SubmitForm.tsx:46.
- **문제:** JPEG는 첫 3바이트 등만 보고 저장한다. 실제 실행에서 JPEG 헤더와 0으로 구성된 12바이트도 upload 호출에 도달했다. 클라이언트 해상도 검사는 디코드 후이므로 압축 파일 8MB 한도가 디코드 OOM을 보장해 막지는 않는다. 미리보기 object URL도 해제하지 않는다.
- **수정 방향:** 허용 이미지의 실제 디코드·치수·재인코딩 검증 위치를 정하고 실패를 명확히 처리한다. 디코드 전 가능한 치수 제한과 결과 바이트 제한을 적용하며 미리보기 교체·unmount 시 revokeObjectURL을 호출한다. 실제 취약한 이미지 디코더 악용은 확인하지 않았다.

### [L-07] 웹에 배포되는 폰트·라이브러리의 라이선스 고지 보존 증거가 부족함 — 확인 필요

- **심각도: LOW**
- **파일:라인:** apps/web/app/layout.tsx:4, apps/web/package.json:16, apps/web/node_modules/@fontsource/inter/LICENSE:56.
- **문제:** 세 폰트를 self-host하지만 프로젝트의 별도 LICENSE/NOTICE 산출물은 발견하지 못했다. 설치 폰트의 OFL은 배포 사본에 저작권·라이선스 보존을 요구한다. 폰트 내부 메타데이터나 production 번들 주석이 이를 충족할 수 있으므로 고지 페이지 부재만으로 위반을 단정하지 않는다.
- **수정 방향:** production에 전달되는 폰트·JS 사본의 고지 보존을 확인하고 필요하면 THIRD_PARTY_NOTICES와 라이선스 파일을 함께 배포한다. 패키지별 조건을 확인하며 OSS 사용 자체를 권리 침해로 간주하지 않는다.

### [L-08] 로그인 후 원래 목적지로 복귀하지 않음

- **심각도: LOW**
- **파일:라인:** apps/web/app/(write)/submit/page.tsx:17, apps/web/app/(auth)/login/page.tsx:26, apps/web/app/(auth)/login/LoginForm.tsx:20.
- **문제:** 보호 페이지는 next를 붙여 보내지만 이메일 로그인은 항상 /로 이동하고 GoogleButton도 next="/"로 고정된다. 댓글·업로드·편집을 위해 로그인한 사용자의 작업 흐름이 끊어진다.
- **수정 방향:** 검증된 내부 next를 두 로그인 방식 모두 전달한다. 기존 callback의 origin·역슬래시·프로토콜 상대 URL 검사를 유지한다.

### [L-09] 일부 보안 설명이 실제 실행 동작보다 강한 보장을 주장함

- **심각도: LOW**
- **파일:라인:** apps/web/app/(auth)/actions.ts:5, apps/web/app/(auth)/actions.ts:83, packages/core/src/authService.ts:103, packages/core/src/mappers.ts:12, apps/web/node_modules/@supabase/ssr/src/utils/constants.ts:6.
- **문제:** 서버 액션으로 보내는 비밀번호·코드도 브라우저의 POST 요청 본문에 존재한다. 기본 SSR 쿠키는 httpOnly:false이므로 “HttpOnly 쿠키” 설명도 맞지 않는다. safeImg의 HTTP(S) 제한은 외부 추적 픽셀을 차단하지 않는다.
- **수정 방향:** 설명을 실제 보장에 맞추고 HTTPS·민감정보 로깅 금지·출처 제한 등 각각의 방어를 구분한다. browser client가 쿠키를 사용하는 구조에서 HttpOnly만 임의로 켜는 수정은 피한다.

## 사실/법적 이슈

아래 항목은 위 이슈의 재분류이며 건수에 중복 포함하지 않는다.

| 항목 | 실제 확인 | 연결 이슈 |
| --- | --- | --- |
| 동의 전 본문 열람 | 미동의 로그인 상태의 약관·개인정보 페이지가 리다이렉트됨 | H-01 |
| 국외 이전·쿠키·파기·보존·선택 동의 | 코드에서 사용하는 처리와 문서의 구체성이 부족함. 실제 계약·리전 확인 필요 | H-02 |
| 웹·앱의 모든 기능 동등 제공 | Apple 로그인·복구 경로 및 댓글·프로필 신고 UI에 공백 | H-04, M-20 |
| 실시간 랭킹·알림 | 웹은 스냅샷 조회와 탭 캐시이며 실시간 갱신·폴링 없음 | M-20 |
| 신고·24시간 조치 약속 | packages/core/src/legal.ts:33은 작품·댓글·프로필 신고 및 위반 확인 시 접수 후 24시간 이내 조치를 약속하지만 apps/web/app/post/[id]/CommentList.tsx:86과 apps/web/app/u/[id]/page.tsx:88에는 신고 UI가 없음. 24시간 운영 SLA 이행은 코드로 확인 불가. UI를 보완하고 실제 운영 인력·절차와 약속을 맞춰야 함 | M-05, M-20 |
| 계정 삭제 시 영구 파기 | apps/web/app/(account)/settings/SettingsView.tsx:114의 전면 삭제 안내는 외부 delete-account와 DB cascade·Storage·백업 정책 검증이 필요 | H-02, L-01 |
| App Store 출시 상태 | Apple API에서 바이브랩 출시와 ID 일치 확인. 허위 출시로 지적하지 않음 | 문제 없음 |
| Google Play | 빈 URL·coming-soon 상태이며 클릭 불가능한 “출시 예정”으로 표시. 출시된 것처럼 안내하지 않음 | 문제 없음 |
| 상표·배지 | 자체 제작 App Store 배지는 공식 자산 사용 지침과 불일치 | M-21 |
| OSS 고지 | 패키지 라이선스는 존재. 최종 배포 사본에서 보존되는지는 미확인 | L-07 |
| 수치·안전성 과장 | 검토 UI에서 “100% 안전” 또는 임의 가입자 수 등은 발견하지 못함. 프로필의 제한된 목록 길이·0 폴백은 통계 정확성 문제 | M-10 |

iOS 검증 근거: [Apple lookup API](https://itunes.apple.com/lookup?id=6841915325&country=kr), [바이브랩 App Store](https://apps.apple.com/kr/app/id6841915325). 서버 위치, 개인정보 삭제의 실제 완결성, 24시간 신고 대응은 외부 운영 증거 없이는 사실 여부를 확정할 수 없다.

## 긍정적으로 잘 된 점

- **인증 서버 경계:** 쓰기·계정 서버 액션에 getUser가 있고, 관리자 액션에도 requireAdmin이 있다. UI에서 버튼을 숨기는 것만으로 권한을 대신하지 않는다. apps/web/app/(write)/actions.ts:37, apps/web/app/admin/actions.ts:18.
- **썸네일 IDOR 방어:** Supabase 공개 URL prefix·본인 디렉터리·파일명 규칙을 검사하고 삭제에도 재확인한다. 소유자 불일치·추가 하위경로를 거부하는 것을 확인했다. packages/core/src/uploadService.ts:71, packages/core/src/uploadService.ts:88.
- **오픈 리다이렉트 방어:** OAuth callback과 consent 목적지에 내부 경로·역슬래시·origin 검증이 있다. 확인된 외부 리다이렉트 우회는 없다. apps/web/app/auth/callback/route.ts:13, apps/web/app/consent/ConsentForm.tsx:9.
- **OAuth/CSRF 기본 구조:** 세 클라이언트가 PKCE와 detectSessionInUrl:false를 일치시킨다. callback은 코드 교환을 사용하고 서버 액션 Origin 검사를 끄는 설정이 없다. 운영 OAuth 허용 URL과 CSRF 거부 동작은 별도 검증이 필요하다. apps/web/lib/supabase/env.ts:19, apps/web/app/auth/callback/route.ts:31.
- **XSS 컨텍스트 구분:** 사용자 문자열은 JSX로 렌더하며 두 JSON-LD 삽입은 safeJsonLd를 사용한다. 외부 작품 링크는 HTTP(S) 검증과 noopener/noreferrer를 적용한다. packages/core/src/seo.ts:38, apps/web/app/post/[id]/page.tsx:87, apps/web/app/u/[id]/page.tsx:62.
- **쿼리 보호:** 피드 커서 문자 형식을 제한하고 검색의 PostgREST 논리식에는 escaping을 적용한다. 임의 SQL 실행 경로는 발견하지 못했다. 태그 검색의 기능 결함과 SQL injection은 구분했다. packages/core/src/postService.ts:55, packages/core/src/postService.ts:413.
- **SSR 기본 관례:** cookies·params·searchParams를 await하고, useSearchParams는 Suspense 안에 둔다. 상대시각은 마운트 후 계산하고 DTO mapper에는 Date.now를 넣지 않는다. apps/web/app/page.tsx:77, apps/web/lib/usePostDisplay.ts:18.
- **오류·시크릿 기본 처리:** 환경변수 누락은 throw하여 잘못된 클라이언트로 진행하지 않는다. 검토 코드에 비밀번호·OTP console.log나 특권키 할당은 없었다. app/error.tsx:19의 console.error는 오류 식별용이며 디버그 로그 유출로 과장하지 않았다.
- **목록·접근성 기반:** 주요 쿼리는 join·배치 조회·LIMIT을 사용하며 작품마다 추가 조회하는 전형적 N+1은 발견하지 못했다. lang="ko", 기본 focus-visible, 폼 label, 주요 히어로 reduced-motion 처리가 있다. 실제 키보드·스크린리더 동작은 브라우저에서 별도 검증해야 한다.
- **로그아웃 오탐 제외:** 설치된 Supabase Auth 구현은 scope:'local'에서 네트워크 요청 전에 로컬 세션을 제거한다. 오래된 라이브러리 동작을 전제로 “네트워크 장애 시 반드시 세션 잔류”라는 지적을 하지 않았다.

## 출시 전 완료 조건

1. H-01~H-04를 해결하고 미동의 계정·기존 Apple 계정·용량 경계 이미지의 실제 사용자 경로를 검증한다.
2. 세션 갱신, 업로드 정리, 프로필 URL 정책, 모더레이션, 알림 읽음, E2E 오탐·부작용을 우선 수정한다.
3. 잠금된 배포 커밋에서 Next production build/start와 격리 E2E를 통과시키고, source와 동일한 배포의 정적 자산·SEO·헤더·OAuth를 확인한다.
4. 운영 DB/Edge의 소유권·관리자·동의·차단·숨김·삭제 정책 및 개인정보 처리 계약을 확인한다. LOW 확인 항목을 단순히 “안전”으로 간주하지 않는다.
5. 모바일·키보드·스크린리더·실제 대비와 production 성능을 확인하고 남은 MEDIUM 항목의 처리 계획을 출시 승인에 포함한다.

이 감사는 소스 수정이나 운영 데이터 변경 없이 수행했다. 타입 검사 통과와 메모리 재현 결과를 프로덕션 빌드·브라우저 E2E 통과로 확대 해석하지 않는다.


---

# Claude 수정 결과 (2026-12-22)

codex 감사 후 Claude가 **코드로 해결 가능한 이슈**를 수정했다. 전체 core+web tsc 통과, production build EXIT=0(15 정적페이지·bailout 0), E2E 24 passed.

## ✅ 수정 완료 (코드)

| ID | 이슈 | 수정 내용 |
|----|------|----------|
| H-01 | 동의 게이트가 약관 본문 차단 | middleware EXEMPT에 /terms·/privacy 추가, 동의/가입 폼에 약관 본문 링크, 동의 화면에 "동의하지 않고 로그아웃" |
| H-03 | 8MB 안내 vs 서버액션 1MB 한도 충돌 | next.config serverActions.bodySizeLimit '4mb'(Vercel 4.5MB 아래) + imageResize가 결과>2.8MB면 품질 단계 하향 재압축 |
| M-01 | 리다이렉트에 갱신 세션쿠키 유실 | middleware redirectWithCookies 헬퍼로 갱신쿠키 복사 |
| M-02 | 아바타 외부 URL 허용(추적) | updateProfile이 새 아바타는 isOwnedThumbnailUrl 검증(본인 Storage만) |
| M-03 | 작품수정/프로필 입력검증 누락 | assertPostInput 공통함수(create·update 동일), updateProfile 닉네임/소개 길이·필수 검증 |
| M-07 | 검색 응답 레이스(stale 결과) | seq 카운터로 최신 요청만 반영 + unmount 정리 |
| M-11 | 비-UUID가 DB오류로 | getById·getProfileById에 isUuid 가드 → null → notFound() |
| M-22 | PostCSS 8.4.31 권고 4건 | pnpm.overrides postcss@<8.5.23 → ^8.5.23, audit "No known vulnerabilities" |
| L-04 | 관리자 날짜 TZ 불일치 | toLocaleDateString에 timeZone:'Asia/Seoul' |
| L-05 | 태그 저장↔검색 정규화 불일치 | 검색 정규화를 저장 규칙과 일치(점·하이픈 보존, 주입문자만 제거) |
| L-08 | 로그인 후 next 복귀 안 함 | login page가 next 전달, LoginForm·GoogleButton이 safeNext로 복귀 |

## ⏳ 코드 밖 — 사용자/운영 결정 필요 (미수정)

| ID | 이슈 | 필요 조치 |
|----|------|----------|
| **H-02** | 개인정보 국외이전 동의·고지 불완전 | **법적 결정**: 실제 수탁자·리전(Supabase/SMTP/Vercel) 확인 → 처리방침 보강, 국외이전 별도 동의 설계. legal.ts 문구는 실제 처리와 일치시켜야 함 |
| **H-04** | 기존 Apple 전용 회원 웹 로그인 불가 | **제품 결정**: 웹 Sign in with Apple 추가 or 계정연결/비번설정 경로. Apple Developer 설정 필요 |
| M-05 | 관리자 user신고가 실제 제재 없이 종결 | 운영 정책: 신고 대상별 조치·감사기록 설계 |
| M-10/M-13 | 목록 페이지네이션·사이트맵 120개 한도 | 데이터 성장 시 커서·분할 사이트맵(현재 작품 8개라 당장 영향 없음) |
| M-17 | Vercel 배포 파이프라인/커밋 | **배포 단계**: 사용자가 "배포는 나중에 모아서" 지시 → 배포 시 처리 |
| M-21 | App Store 배지 공식자산 미사용 | Apple 공식 배지 파일 다운로드 필요(에셋) |
| L-01/L-02/L-07 | RLS·보안헤더·OSS고지(확인필요) | 운영 DB 정책·Vercel 헤더·배포 번들 확인(배포 단계) |

## 남긴 MEDIUM (영향 낮음·데이터 의존, 추후)
M-04(업로드 고아파일 정리), M-06(서버 재검증 후 state), M-08(목록 에러 UI), M-09(알림 읽음 범위), M-12(OG/robots 자산), M-14(ISR 캐시 분리), M-15/M-16(E2E 개선), M-18/M-19(a11y·대비), M-20(실시간 랭킹 문구) — 배포 전 또는 운영 중 점진 개선.

---

# H-02 · H-04 추가 수정 (2026-12-22, 사용자 승인)

사용자가 "H-02 개인정보방침 보강 + H-04 Apple 웹 로그인 추가"를 승인 → 코드 범위 내 수정 완료.

## H-02 개인정보 처리방침 보강 (legal.ts)
- **국외 이전 별도 섹션 분리**(제6조): 이전 항목·받는 자·국가·일시·방법·목적·기간 명시. 개인정보보호법 §28조의8 "계약 이행에 필요한 처리위탁·보관" 적법 근거 명기(서비스 제공 필수불가결).
- **보유·파기 기간 구체화**(제3조): 파기 방법·시점, 법령 예외(접속로그 3개월/전자상거래 분쟁기록 3년).
- **쿠키 고지 신설**(제7조): 인증 세션 쿠키만 사용, 광고·추적 제3자 쿠키 없음.
- **마케팅 철회 경로**(제9조): 수신 동의 철회 안내.
- 동의/가입 폼에 "(개인정보 국외 이전 포함)" 명시 + 약관 본문 링크.
- ⚠️ **사용자 확인 필요**: 실제 Supabase DB 리전(대시보드 확인). legal.ts는 "국외 소재 가능"으로 표기 — 만약 Seoul 리전이면 문구 조정. 최종 법무 검토 권장.

## H-04 Apple 웹 로그인 (코드 완료, 외부 설정 대기)
- `app/(auth)/AppleButton.tsx` 신규(GoogleButton 패턴, signInWithOAuth apple, 공식 검은 버튼).
- login·signup 페이지에 배치. next 복귀 지원.
- 🔴 **외부 설정 필요(docs/APPLE-WEB-SIGNIN-SETUP.md)**: Apple Developer Service ID(Primary App ID=iOS 앱 ID로 설정해야 같은 계정 연결)·Sign in with Apple Key·Supabase Apple provider(Client Secret JWT, 6개월 만료)·릴레이 이메일 계정 연결 검증. 설정 전엔 버튼이 "준비 중" 안내.

## 최종 상태
- core+web tsc EXIT=0 · production build EXIT=0(15 정적·bailout 0) · E2E 24 passed · pnpm audit "No known vulnerabilities"
- **코드로 가능한 codex 이슈 전부 처리**(HIGH 4 + MEDIUM/LOW 7 + H-02/H-04 코드분).
- 남은 것은 **배포 단계 작업**(M-17 Vercel 커밋/CI, M-21 공식배지, 보안헤더, RLS 운영검증)과 **H-04 외부 설정**·**H-02 리전 확인/법무검토**.

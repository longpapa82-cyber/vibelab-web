# iOS 모바일 웹 Google 로그인 → 앱 오실행·홈 튕김 진단

검토일: 2026-12-22 KST. 웹 HEAD `52459fbb61745d87be68da3ac45cf8e2c1c02d87`, 앱 HEAD `9986880a6e46aa0fd8beaf5e201e5050702aef2c` 기준.

이 문서의 파일 경로는 `/Users/hoonjaepark/projects/` 기준이다. `vibelab-web/`는 웹 저장소, `vibeLab/preview/`는 앱 저장소다. **확정**은 소스·현재 HTTP 응답·명시한 로컬 검증으로 확인한 사실이고, **유력 추정**은 문제가 발생한 아이폰의 기록이 필요한 사건 원인이다. 코드는 수정하지 않았으며, 결과물은 이 파일 하나다.

## ① 근본원인 — 확정과 추정

### 핵심 판정

**가장 유력한 전체 경로는 `웹 OAuth 완료 → /post/{id} 복귀 → 기기에 남은 Universal Link 연결로 앱 실행 → 불완전한 상세 데이터로 렌더링 오류`다. 이 중 상세 화면 오류는 코드와 로컬 실행으로 확인했고, 실제 아이폰의 앱 실행 URL·기기 캐시·프로세스 종료 원인은 아직 확정할 수 없다.** 웹의 복귀 경로, 이전 AASA 규칙, 앱의 링크 수신 및 상세 화면 계약이 이 경로에서 맞물린다. 근거: `vibelab-web/apps/web/app/auth/callback/route.ts:38`, `:45`, `:53`; `vibelab-web/public/.well-known/apple-app-site-association:7`; `vibeLab/preview/src/lib/deeplink.ts:68`; `vibeLab/preview/src/DetailScreen.tsx:43`, `:52`, `:231`.

### F1. [확정·높음] 앱의 `/post` 딥링크에는 실제 런타임 오류가 있다

1. 링크 핸들러는 `Detail`에 **`{ post: { id: postId } }`만** 전달한다. 완전한 작품 데이터는 전달하지 않는다. 근거: `vibeLab/preview/src/lib/deeplink.ts:66`–`:69`.
2. 상세 화면은 이를 완전한 `Post`로 간주하고 React Query의 `initialData`로 넣는다. `staleTime: 15_000`이어서 빈 캐시에서도 이 불완전한 값을 처음에는 최신 데이터로 취급한다. 근거: `vibeLab/preview/src/DetailScreen.tsx:40`–`:56`. 실제 `Post`에는 `type`, `tags` 등 필수 필드가 있다: `vibeLab/preview/src/data.ts:1`–`:7`.
3. 로딩 분기 없이 `post.type.toUpperCase()`와 `post.tags.map(...)`을 실행하므로, 해당 작품의 완전한 캐시가 없는 진입에서 `TypeError`가 발생한다. 근거: `vibeLab/preview/src/DetailScreen.tsx:202`, `:231`, `:267`.
4. 소스의 딥링크 모듈을 메모리에서 실행하고 설치된 React Query로 초기 데이터를 확인했다. 실제 전달값은 `{"post":{"id":"review-fixture"}}`, 쿼리 결과는 `status: success`, `isStale: false`였고, 위 두 표현식에서 각각 `undefined`의 `toUpperCase`/`map` 접근 오류가 발생했다. 파일·테스트 코드는 생성하지 않았다. 검증 대상: 위 1–3의 소스.

**확정 범위:** 딥링크 입력과 상세 화면의 데이터 계약이 깨져 있다. **미확정 범위:** 이 오류가 보고된 아이폰에서 발생한 바로 그 크래시인지, OS가 앱을 종료해 아이폰 홈으로 돌아갔는지는 기기 크래시 로그가 필요하다. 이번 검증은 네이티브 앱 전체 실행을 재현한 것이 아니다. 사용자 보고도 홈 화면의 종류를 구분하지 않는다: `vibelab-web/claudedocs/CODEX-REVIEW-REQUEST.md:4`–`:9`.

앱 내부의 Feed 홈에 남는 현상이라면 별도 경로도 있다. 인식하지 못하는 URL은 무시하고, Navigator의 첫 화면은 Feed다. 앱이 로그아웃 상태면 웹 로그인과 별개로 LoginScreen에서 멈춘다. 따라서 “홈으로 튕김”을 모두 같은 현상으로 묶으면 안 된다. 근거: `vibeLab/preview/src/lib/deeplink.ts:53`, `:84`–`:89`; `vibeLab/preview/App.tsx:94`–`:98`, `:150`–`:161`.

### F2. [유력 추정·높음] 앱 오실행은 `/post/{id}` Universal Link 전환이다

댓글 로그인은 `next=/post/{id}`를 만들고, 콜백은 세션 교환 및 동의 확인 후 그 경로로 HTTP 리다이렉트한다. 이전 AASA는 정확히 `/post/*`를 앱에 연결하며, 앱에는 `applinks:vibelab.link` entitlement가 있다. 이것이 확인된 소스에서 가장 직접적인 앱 실행 경로다. 근거: `vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:94`; `vibelab-web/apps/web/app/(auth)/login/page.tsx:20`, `:35`; `vibelab-web/apps/web/app/auth/callback/route.ts:42`–`:53`; `vibelab-web/public/.well-known/apple-app-site-association:5`–`:8`; `vibeLab/preview/ios/VibeLab/VibeLab.entitlements:11`–`:14`.

다만 **앱 전환은 항상 발생하지 않는다.** 같은 도메인 탐색은 브라우저에 유지될 수 있고, 브라우저·사용자 선택·리다이렉트 시작 맥락도 영향을 준다. [Apple TN3155](https://developer.apple.com/documentation/technotes/tn3155-debugging-universal-links).

### F3. [확정] 최신 AASA 배포는 성공했다. 기존 기기 반영까지 증명하지는 않는다

2026-12-22 **18:46:53 KST**에 리다이렉트를 자동 추적하지 않는 GET으로 확인했다.

| 조회 대상 | 실제 결과 | 관련 파일 근거·해석 |
|---|---|---|
| [원본 AASA](https://vibelab.link/.well-known/apple-app-site-association) | `200`, `application/json`, `Server: Vercel`, `applinks.details: []`, `Age: 412` | 현재 라우트와 일치. `vibelab-web/apps/web/app/.well-known/apple-app-site-association/route.ts:22`–`:36` |
| [Apple CDN AASA](https://app-site-association.cdn-apple.com/a/v1/vibelab.link) | `200`, `application/json`, `details: []`, `Apple-From`은 위 원본 URL, `Age: 3`, `Cache-Control: max-age=21600,public` | 이번 조회에서 도달한 CDN도 최신 빈 규칙. 모든 CDN 노드나 문제 기기 캐시를 확인한 것은 아님. 비교 대상은 위 라우트 `:25` |
| [루트 위치 AASA](https://vibelab.link/apple-app-site-association) | `404`, HTML | 이 경로가 현재 다른 허용 규칙을 제공한다는 증거 없음. `.well-known` 위치가 정상 제공되므로 루트 404만으로 실패 판정하지 않음. 근거: 위 라우트 `:33`–`:36`, [Apple associated domains](https://developer.apple.com/documentation/xcode/supporting-associated-domains) |

현재 `details: []`가 **기기에 적용되면** 이 AASA에는 앱으로 연결할 경로가 없다. 앱의 associatedDomains 하나만으로 AASA를 무시하고 모든 경로를 열 수는 없다. `webcredentials`는 `applinks`와 별도 서비스이며 이를 남긴 것이 `/auth/callback`을 앱으로 보내는 규칙은 아니다. 근거: `vibelab-web/apps/web/app/.well-known/apple-app-site-association/route.ts:23`–`:29`; `vibeLab/preview/app.json:16`; [Apple associated domains](https://developer.apple.com/documentation/xcode/supporting-associated-domains).

**기기 캐시 잔존은 유력하지만 미확정이다.** Apple은 설치 시 CDN에서 받고, 이후 대략 주 단위로 갱신을 확인하며, 재설치로 새 버전을 받을 수 있다고 설명한다. 원본 `Cache-Control`이나 웹 재배포가 기기 캐시를 즉시 무효화하지는 않는다. 따라서 “재설치로만 해결”도 틀리다. 현 규칙: 위 라우트 `:25`; 갱신 근거: [Apple TN3155 — Apple CDN](https://developer.apple.com/documentation/technotes/tn3155-debugging-universal-links#Understand-Apples-CDN).

기존 조치의 평가는 **“AASA 제공 문제는 해결, 기존 설치 기기의 즉시 차단은 보장하지 못함”**이다. `.well-known` 제외 matcher도 반영돼 있다. 동일 라우트 신설·동일 배포를 다시 하라는 권고는 하지 않는다. 근거: `vibelab-web/apps/web/middleware.ts:97`–`:102`; 위 HTTP 실측. 라우트 주석의 “로그인 직후 앱 전환 차단” 설명은 실제 기기 검증을 대신하지 못한다: `vibelab-web/apps/web/app/.well-known/apple-app-site-association/route.ts:9`–`:12`.

### F4. [확정] 저장소에는 서로 다른 AASA 정의가 남아 있다

| 구현 | 내용 | 판정 |
|---|---|---|
| `vibelab-web/apps/web/app/.well-known/apple-app-site-association/route.ts:25` | 빈 `details` | 현재 Vercel 실측과 일치 |
| `vibelab-web/public/.well-known/apple-app-site-association:5`–`:8` | `/post/*`, `/u/*` 허용 | 이전 정책이 소스에 잔존 |
| `vibelab-web/functions/_middleware.js:9`–`:19`, `:50`–`:51` | `/post/*`, `/u/*` JSON 직접 응답 | 이전 Cloudflare 배포 경로의 정책이 잔존 |

이는 **배포 경로 변경 시 재발 위험**이며, 지금 Vercel이 옛 파일을 제공한다는 증거는 아니다. 현재 Next 배포 설정은 `vibelab-web/apps/web/vercel.json:3`–`:5`, 실제 응답은 F3과 같다.

### F5. [확정] iOS·Android·커스텀 스킴은 구분해야 한다

| 레이어 | 확인 결과와 의미 | 파일:라인 |
|---|---|---|
| iOS associatedDomains | `applinks:vibelab.link`. 경로 선택은 AASA와 함께 결정됨. `/auth/callback` 등록 자체는 없음 | `vibeLab/preview/app.json:16`; `vibeLab/preview/ios/VibeLab/VibeLab.entitlements:11`–`:14` |
| Android intentFilters | HTTPS `vibelab.link`의 `/post`, `/u` prefix. **아이폰 동작 원인이 아님** | `vibeLab/preview/app.json:31`–`:37`; [Expo SDK 58 app config](https://docs.expo.dev/versions/v58.0.0/config/app/#intentfilters) |
| Android 생성물 | 로컬 Manifest에는 `/post`만 있어 app.json의 `/u`와 차이가 있음. 출시 바이너리 확인 필요 | `vibeLab/preview/android/app/src/main/AndroidManifest.xml:34`–`:38` |
| 일반 URL scheme | `vibelab`, 네이티브 생성물에는 bundle ID scheme도 존재. 해당 scheme URL을 실제 열어야 작동하며 HTTPS URL을 자동 변환하지 않음 | `vibeLab/preview/app.json:10`; `vibeLab/preview/ios/VibeLab/Info.plist:27`–`:34`; [Expo custom schemes](https://docs.expo.dev/linking/into-your-app/) |
| Google iOS scheme | reversed iOS client ID를 plugin에 주입하며 네이티브 plist에도 등록됨. 앱 Google 로그인에 필요한 별도 경로 | `vibeLab/preview/app.config.js:11`–`:25`; `vibeLab/preview/ios/VibeLab/Info.plist:36`–`:40`; `vibeLab/preview/src/lib/google.ts:20`–`:25` |
| 앱 링크 핸들러 | `Linking.getInitialURL()`과 URL 이벤트로 `/post`, `/u`만 해석. `/auth/callback`은 `null`. **OS가 앱을 연 뒤 실행되므로 JS에서 무시해도 앱 실행 자체는 막지 못함** | `vibeLab/preview/src/lib/deeplink.ts:30`–`:53`, `:84`–`:98`; `vibeLab/preview/App.tsx:59`; [Expo URL handling](https://docs.expo.dev/linking/into-your-app/) |
| 앱 Supabase 로그인 | Google native `signIn()`의 ID token을 `signInWithIdToken()`에 전달. 웹 OAuth 콜백 세션을 수용하는 구현은 아님 | `vibeLab/preview/src/lib/auth.ts:89`–`:104`; `vibeLab/preview/src/lib/supabase.ts:45`–`:53` |

네이티브 파일은 로컬 생성물로도 교차검증했지만 **문제 아이폰에 설치된 서명 바이너리와 같다고 단정하지 않는다.** `ios/`, `android/`는 Git 제외 대상이며, 로컬 iOS build number는 `24`다. 근거: `vibeLab/preview/.gitignore:39`–`:41`; `vibeLab/preview/ios/VibeLab/Info.plist:43`–`:44`; `vibeLab/preview/app.json:14`.

## ② 트리거 URL 분석 — 핵심 질문 1·2의 답

### 소스와 공개 응답으로 확인한 OAuth 흐름

```text
https://vibelab.link/post/{id}
  → /login?next=/post/{id}
  → https://ugnidrddovpsykhenczb.supabase.co/auth/v1/authorize
      provider=google
      redirect_to=https://vibelab.link/auth/callback?next=%2Fpost%2F{id}
  → https://accounts.google.com/o/oauth2/v2/auth
      redirect_uri=https://ugnidrddovpsykhenczb.supabase.co/auth/v1/callback
  → Supabase /auth/v1/callback                 [인증 완료 후 구간은 실기기 미관측]
  → https://vibelab.link/auth/callback?next=...&code=<redacted>
  → exchangeCodeForSession(code)
  → 기존 동의 사용자: https://vibelab.link/post/{id}   ← 가장 유력한 앱 실행 후보
    신규/동의 조회 실패: /consent?next=... → 동의 완료 후 /post/{id}
    코드 없음/교환 오류: /login?error=oauth
```

근거: `vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:94`; `vibelab-web/apps/web/app/(auth)/GoogleButton.tsx:16`–`:18`; `vibelab-web/apps/web/app/auth/callback/route.ts:35`–`:56`; `vibelab-web/apps/web/app/consent/ConsentForm.tsx:13`, `:33`–`:34`. Apple 버튼도 같은 HTTPS `redirectTo`를 사용한다: `vibelab-web/apps/web/app/(auth)/AppleButton.tsx:18`–`:20`.

**추가 실측:** 18:48:00 KST, 위 Supabase `/authorize`에 공개 GET을 보내 최초 `302`만 확인했다. Google의 `redirect_uri`는 `https://ugnidrddovpsykhenczb.supabase.co/auth/v1/callback`이었다. 선택된 Google client ID는 `628809869373-liln3sdj2lc092tmv45hal4pnearrmr4.apps.googleusercontent.com`으로, 로컬 앱 plist의 iOS reversed scheme에 대응하는 ID와 달랐다. 인증 완료·계정 로그인은 수행하지 않았다. 따라서 이 관측은 **인증 시작 단계가 iOS scheme을 직접 사용한다는 가설을 지지하지 않으며**, 완료 후 Supabase 최종 복귀 URL까지 증명하지는 않는다. 비교 근거: `vibeLab/preview/ios/VibeLab/Info.plist:39`; `vibelab-web/docs/APPLE-WEB-SIGNIN-SETUP.md:41`.

18:48:37 KST에는 실제 `/login` HTML에 연결된 JS도 읽었다. `/_next/static/chunks/app/(auth)/login/page-3153b3415ebefb3d.js`에 동일한 `location.origin + /auth/callback?next=...`와 위 Supabase host가 있었다. 로컬 소스에만 남은 설정을 보고 판단한 것은 아니다. 비교 근거: `vibelab-web/apps/web/app/(auth)/GoogleButton.tsx:18`; `vibelab-web/apps/web/lib/supabase/env.ts:6`, `:15`.

| 후보 URL | 현재 자료에 따른 판정 | 근거 |
|---|---|---|
| `https://vibelab.link/post/{id}` | **유력 추정.** 댓글 로그인 복귀 목적지이며 옛 AASA에 매칭. 최신 빈 AASA가 적용된 기기에는 매칭 없음 | 웹 콜백 `vibelab-web/apps/web/app/auth/callback/route.ts:53`; 옛 AASA `vibelab-web/public/.well-known/apple-app-site-association:7`; 최신 라우트 `vibelab-web/apps/web/app/.well-known/apple-app-site-association/route.ts:25` |
| `https://vibelab.link/auth/callback?next=/post/{id}&code=...` | **검토한 신·구 AASA에는 매칭 없음.** 쿼리에 `/post`가 들어 있다는 이유로 경로 `/post/*`와 매칭되지 않음. 앱 JS도 이 URL을 무시 | 옛 AASA `:6`–`:8`; `vibeLab/preview/src/lib/deeplink.ts:36`–`:53`; [AASA components](https://developer.apple.com/documentation/xcode/supporting-associated-domains) |
| Google → `https://ugnidrddovpsykhenczb.supabase.co/auth/v1/callback` | 공개 302에서 확인한 중간 콜백. 검토 앱 entitlement에는 이 host가 없어 현재 설정상 vibeLab Universal Link 대상이 아님 | `vibeLab/preview/ios/VibeLab/VibeLab.entitlements:11`–`:14`; 위 최초 302 실측 |
| `vibelab://...`, bundle ID scheme, Google reversed scheme | 앱을 열 수 있는 등록은 존재. 하지만 웹 버튼·콜백에서 이 scheme을 생성하는 근거는 없음 | `vibeLab/preview/ios/VibeLab/Info.plist:27`–`:40`; `vibelab-web/apps/web/app/(auth)/GoogleButton.tsx:18`; `vibelab-web/apps/web/app/auth/callback/route.ts:24`–`:29`, `:53` |
| `/`, `/consent`, `/login` | 검토한 옛 AASA에도 매칭 없음. `next` 없는 로그인은 `/`가 기본이므로 댓글 진입과 별도 비교해야 함 | `vibelab-web/apps/web/app/(auth)/GoogleButton.tsx:10`; `vibelab-web/apps/web/app/auth/callback/route.ts:38`, `:48`, `:56`; 옛 AASA `:6`–`:8` |

**Q1 답:** 실제 사건의 “정확한 트리거 URL”은 아직 미확정이고, 가장 유력한 후보는 **콜백 처리 이후 `https://vibelab.link/post/{id}`**다. 이를 `/auth/callback`이라고 확정할 소스 근거는 없다. 콜백의 `Location`과 앱이 수신한 URL을 같은 재현에서 확보하면 확정할 수 있다. 근거: 위 후보 표 및 `vibeLab/preview/src/lib/deeplink.ts:94`–`:97`.

**Q2(a) 답:** 최신 AASA 배포 후에도 뜨는 것은 **기기 캐시 잔존으로 설명 가능**하다. 현재 원본·이번 Apple CDN 조회는 이미 비어 있으므로 “CDN이 아직 옛 규칙”이라고 확정하면 안 된다. 삭제·재설치는 검증 수단이지 유일한 해결책이 아니다. 근거: ① F3, 최신 라우트 `vibelab-web/apps/web/app/.well-known/apple-app-site-association/route.ts:25`.

**Q2(b) 답:** 검토한 자료에는 `/auth/callback`이나 `/*`를 허용하는 AASA가 없다. iOS associatedDomains는 host 연결이고 Android intentFilters는 아이폰에 적용되지 않는다. `middleware`도 `/auth`를 동의 리다이렉트에서 면제하고 `.well-known`을 matcher에서 제외한다. 근거: `vibelab-web/public/.well-known/apple-app-site-association:6`–`:8`; `vibeLab/preview/app.json:16`, `:31`; `vibelab-web/apps/web/middleware.ts:62`–`:64`, `:101`.

**Q2(c) 답:** 현재 웹 소스·배포 JS·최초 302에는 custom scheme 전환 증거가 없다. 다만 **운영 Supabase Site URL과 Redirect URLs의 실제 값은 미확인**이므로, 허용되지 않는 `redirectTo`가 fallback으로 바뀌는 분기는 배제하지 않는다. Supabase는 허용된 명시 목적지가 없으면 허용된 요청 사이트의 루트 또는 Site URL을 사용할 수 있다. 실제 최종 `Location`이 scheme이면 이 분기를 우선 진단해야 한다. `vibeLab/supabase/config.toml:123`–`:125`의 localhost 값은 로컬 설정이며 운영값의 증거가 아니다. 웹 전달값 근거: `vibelab-web/apps/web/app/(auth)/GoogleButton.tsx:18`; 동작 근거: [Supabase Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls).

## ③ 레이어별 구체적 수정안 — 제안만, 미적용

### 웹·인증 설정

| 수정안 | 구체적 대상·조건 | 앱 재빌드 |
|---|---|---|
| **기존 설치 앱의 AASA 캐시에 의존하지 않는 웹 전용 host로 로그인·댓글 전 과정을 제공** | 예: 신규 `web.vibelab.link`에 DNS/TLS 및 Vercel domain 연결. 설치된 앱의 entitlement와 wildcard 대상이 아닌 host인지 확인. `/login`, `/auth/callback`, `/consent`, `/post/{id}`를 모두 이 host에서 처리하고 apex로 다시 HTTP 리다이렉트하지 않음. 현재 소스는 `location.origin`, 상대 next, 콜백 request origin을 사용하므로 이 구조에 적합. 근거: `vibeLab/preview/app.json:16`; `vibelab-web/apps/web/app/(auth)/GoogleButton.tsx:18`; `vibelab-web/apps/web/app/auth/callback/route.ts:36`, `:53`; [Apple host별 연결](https://developer.apple.com/documentation/xcode/supporting-associated-domains) | **불필요.** 웹 배포·도메인·Supabase 설정 필요 |
| PKCE 시작과 완료를 같은 웹 origin에 유지 | 새 host를 쓴다면 Google 버튼을 누르기 **전에** 이동하고 거기서 PKCE를 시작. 콜백만 다른 host로 바꾸지 않음. 현재 브라우저/서버 세션은 쿠키 기반이므로 단순한 cross-origin 콜백 변경은 verifier/세션 전달 실패를 만들 수 있음. 근거: `vibelab-web/apps/web/lib/supabase/client.ts:7`–`:12`; `vibelab-web/apps/web/lib/supabase/server.ts:13`–`:22`; `vibelab-web/apps/web/lib/supabase/env.ts:19`–`:21` | 불필요 |
| 운영 Supabase 복귀 설정 확인·필요 시 수정 | Site URL은 의도한 HTTPS 웹 주소, Redirect URLs는 실제 `next` 쿼리를 포함한 callback 요청이 허용되도록 확인. scheme fallback으로 보내지 않도록 구성. 새 host 도입 시 이 host의 콜백도 등록. 근거: `vibelab-web/apps/web/app/(auth)/GoogleButton.tsx:18`; [Supabase Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls) | 불필요 |
| Google provider 설정과 두 종류 콜백 구분 | Google Cloud의 Authorized redirect URI는 **Supabase `/auth/v1/callback`**. Supabase Redirect URLs에는 **웹 `/auth/callback`**. 복수 Google client ID를 쓰면 Web client ID가 먼저인지 확인. 저장소 설계 문서의 Google 콘솔에 웹 콜백을 넣으라는 안내는 이 Supabase 흐름에 맞게 정정. 근거: `vibelab-web/docs/02-design/features/web-auth.design.md:248`–`:252`; ②의 실제 302; [Supabase Google 설정](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) | 불필요 |
| 중복 AASA 정책 통일 | 옛 정적 파일 및 Cloudflare 응답도 현 정책과 일치시키거나 사용되지 않는 배포 경로임을 명확히 정리. 이미 정상인 Next 라우트·matcher 재신설은 불필요. 근거: `vibelab-web/public/.well-known/apple-app-site-association:7`–`:8`; `vibelab-web/functions/_middleware.js:15`–`:16`; `vibelab-web/apps/web/app/.well-known/apple-app-site-association/route.ts:25` | 불필요 |

**같은 도메인 유지가 필수라면 조건부 대안:** 로그인 후 콘텐츠를 `/web/post/{id}` 같은 별도 URL에서 **직접 렌더링**하고, `next`도 그 경로로 보내면 현재 확인된 옛 `/post/*`, `/u/*` 규칙과 겹치지 않는다. `/web/post`에서 다시 `/post`로 30x하면 회피 효과가 사라진다. 새 alias route와 댓글·좋아요의 로그인 복귀 생성부를 함께 조정해야 한다. 이는 기기가 보유한 규칙이 확인된 옛 규칙과 같을 때의 대안이며, 알 수 없는 과거 wildcard까지 회피한다고 보장하지 않는다. 근거: `vibelab-web/public/.well-known/apple-app-site-association:6`–`:8`; `vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:94`; `vibelab-web/apps/web/app/post/[id]/PostActions.tsx:30`; `vibelab-web/apps/web/app/post/[id]/CommentList.tsx:41`; `vibelab-web/apps/web/app/auth/callback/route.ts:53`.

`?web=1` 추가만으로 옛 규칙을 우회하거나, callback을 `/`로 바꾸기만 하거나, 앱 JS에서 URL을 무시하는 방식은 채택하지 않는 편이 맞다. 옛 AASA는 쿼리 제외 규칙이 없고, 세션 교환은 현재 `/auth/callback`에서 하며, JS 핸들러 시점에는 앱이 이미 실행됐기 때문이다. 근거: `vibelab-web/public/.well-known/apple-app-site-association:6`–`:8`; `vibelab-web/apps/web/app/auth/callback/route.ts:42`; `vibeLab/preview/src/lib/deeplink.ts:84`–`:97`.

### 앱

| 수정안 | 구체적 대상·조건 | 재빌드·배포 |
|---|---|---|
| **딥링크 상세 진입 계약 수정** | `Detail`에 typed `postId`를 전달하고, 상세 화면은 ID 조회의 loading/error/not-found를 먼저 처리한 뒤 완전한 Post만 렌더링. 불완전한 `{id}`를 `initialData: Post`로 넣지 않음. 기존 Feed에서 전달하는 완전한 snapshot은 별도로 구분. `route: any`와 느슨한 navigate cast도 typed route 계약으로 연결. 근거: `vibeLab/preview/src/lib/deeplink.ts:56`–`:68`; `vibeLab/preview/src/DetailScreen.tsx:40`–`:56`, `:231`, `:267` | JS 변경이나 **설치 앱에 수정 배포 필요**. 현재 package에 `expo-updates`가 없어 OTA 가능하다고 가정하지 않고 새 앱 빌드·배포를 기본으로 계획. 근거: `vibeLab/preview/package.json:5`–`:43` |
| 웹 도메인의 자동 앱 연결을 제품 정책으로 중단 | `ios.associatedDomains`에서 `applinks:vibelab.link` 제거. 재생성 후 서명된 최종 앱 entitlement에서 제거됐는지 확인. 앱 JS나 AASA 수정과는 별개로 native 설정 변경 | **네이티브 재빌드·업데이트 설치 필수.** 구버전 설치 사용자를 즉시 바꾸지는 못함. 근거: `vibeLab/preview/app.json:16`; `vibeLab/preview/ios/VibeLab/VibeLab.entitlements:13`; [Expo Universal Links native configuration](https://docs.expo.dev/linking/ios-universal-links/#native-app-configuration) |
| Android에도 같은 웹 유지 정책 적용 | `android.intentFilters`의 해당 HTTPS 필터 제거·분리 후 최종 Manifest 확인. iOS 문제 해결의 필수 조치는 아님 | Android 재빌드·업데이트 필요. 근거: `vibeLab/preview/app.json:31`–`:37`; `vibeLab/preview/android/app/src/main/AndroidManifest.xml:34`–`:38` |
| custom scheme은 실제 호출 증거에 따라 처리 | `vibelab://`는 명시적인 “앱에서 열기”용으로 유지 가능. 웹 OAuth를 막겠다고 Google reversed scheme을 일괄 삭제하지 않음. 먼저 잘못된 scheme URL을 생성하는 인증 설정을 수정. 근거: `vibeLab/preview/app.json:10`; `vibeLab/preview/app.config.js:21`–`:25`; `vibeLab/preview/src/lib/google.ts:22`–`:25`; `vibeLab/preview/src/lib/auth.ts:94` | scheme 등록 자체를 바꾸면 네이티브 재빌드 필요. [Expo custom schemes](https://docs.expo.dev/linking/into-your-app/) |

네이티브 수정의 원본은 app config/plugin으로 관리하고 최종 생성물·서명 앱을 검증해야 한다. 로컬 생성물만 고치면 재생성으로 소실될 수 있다. 이 저장소는 native 디렉터리를 제외하고 있으며 동적 config는 app.json을 확장한다. 근거: `vibeLab/preview/.gitignore:39`–`:41`; `vibeLab/preview/app.config.js:9`, `:30`; [Expo CNG](https://docs.expo.dev/workflow/continuous-native-generation/).

**Q3 답:** 앱 재빌드는 항상 필수가 아니다. **웹 전용 host로 전체 흐름을 옮기면 기존 앱의 캐시와 독립적으로 우회할 수 있다.** 반면 **같은 host·같은 `/post` URL의 즉시 전면 차단**은 AASA 재배포만으로 보장할 수 없다. native entitlement 제거는 새 바이너리 설치가 필요하다. 근거: 위 표; `vibeLab/preview/app.json:16`; `vibelab-web/apps/web/app/.well-known/apple-app-site-association/route.ts:25`; [Apple 갱신 주기](https://developer.apple.com/documentation/technotes/tn3155-debugging-universal-links#Understand-Apples-CDN).

## ④ 권장 수정 순서 — 핵심 질문 4의 답

1. **삭제·재설치 전에 문제 기기에서 한 번만 증거를 보존한다.** 콜백 응답의 `Location`, 앱 수신 URL, 종료 로그, 앱 로그인 여부를 같은 시각에 확보한다. 이를 통해 `/post` 전환과 F1 오류가 실제 사건에서도 이어지는지 확정한다. 관측 지점: `vibelab-web/apps/web/app/auth/callback/route.ts:53`; `vibeLab/preview/src/lib/deeplink.ts:94`–`:97`; `vibeLab/preview/src/DetailScreen.tsx:231`.
2. **사용자 웹 이용 복구를 앱 배포와 분리한다.** 캐시 갱신을 기다릴 수 없으면 ③의 웹 전용 host에 전체 흐름을 제공하고, Supabase allowlist·fallback도 함께 확인한다. 실제 URL이 custom scheme으로 확인되면 해당 redirect 설정 수정이 먼저다. 근거: `vibelab-web/apps/web/app/(auth)/GoogleButton.tsx:18`; `vibelab-web/apps/web/app/auth/callback/route.ts:36`, `:53`; `vibeLab/preview/app.json:16`.
3. **확정된 앱 상세 진입 결함을 수정·검증한다.** 캐시 없는 앱의 직접 `/post` 진입에서도 동작하게 만든다. 웹의 AASA를 비워도 이미 보유한 링크·custom scheme 진입에 대한 앱 오류는 남는다. 근거: `vibeLab/preview/src/lib/deeplink.ts:68`; `vibeLab/preview/src/DetailScreen.tsx:52`, `:231`, `:267`.
4. **웹 우선 정책이면 native association도 제거해 새 앱을 배포한다.** iOS가 우선이며 Android는 별도 정책으로 적용한다. 구버전은 2번 웹 우회로 보호하고, 기존 AASA 빈 정책은 유지한다. 근거: `vibeLab/preview/app.json:16`, `:31`–`:37`; `vibelab-web/apps/web/app/.well-known/apple-app-site-association/route.ts:25`.
5. **남은 AASA 정의와 인증 설정 문서를 정리한다.** 배포 방식 변경으로 옛 링크 규칙이나 잘못된 Google callback 안내가 복원되지 않도록 한다. 근거: `vibelab-web/functions/_middleware.js:15`–`:16`; `vibelab-web/public/.well-known/apple-app-site-association:7`–`:8`; `vibelab-web/docs/02-design/features/web-auth.design.md:249`–`:252`.

## ⑤ 검증 방법과 이번 리뷰의 한계

### 이번에 완료한 검증

| 검증 | 결과·범위 |
|---|---|
| 두 repo의 OAuth·AASA·native 설정·링크 핸들러 교차검증 | 위 파일:라인 근거 확인. 로컬 native 생성물도 확인했으나 설치된 iPhone 바이너리는 미확인 |
| 원본·Apple CDN·루트 AASA GET | ① F3의 시각·응답 확인. 기기 로컬 캐시는 미확인 |
| 배포 로그인 JS·Supabase 최초 authorize 302 | ②의 HTTPS callback 확인. Google 인증 완료 후 리다이렉트는 미실행 |
| 앱 딥링크 및 Query 초기값 메모리 검증 | F1의 두 TypeError 확인. 실제 iOS 화면 렌더·프로세스 크래시 재현은 아님 |
| 앱 lint | `node node_modules/eslint/bin/eslint.js . --no-cache`: exit 0, 오류 0·기존 경고 12. 앱 lint 설정: `vibeLab/preview/eslint.config.js:2`–`:9` |
| 앱 typecheck | `node node_modules/typescript/bin/tsc --noEmit --incremental false --pretty false`: exit 0. `any`로 인해 F1이 정적 검사에서 잡히지 않을 수 있음: `vibeLab/preview/src/DetailScreen.tsx:40` |
| 웹 typecheck | `apps/web`에서 같은 `tsc` 명령: exit 0. 기존 tsbuildinfo를 변경하지 않도록 incremental 비활성화. 설정 근거: `vibelab-web/apps/web/tsconfig.json:15` |

운영 Supabase/Google 관리 설정, 인증 완료 HAR, 아이폰 OS/브라우저 종류, 설치 빌드의 entitlement, crash/sysdiagnose는 확보하지 않았다. 이것들 없이 정확한 앱 실행 URL과 사건의 최종 종료 원인을 “확정”이라고 쓰면 과잉 진단이다. 사용자 보고 범위: `vibelab-web/claudedocs/CODEX-REVIEW-REQUEST.md:3`–`:9`; 운영 설정을 대체할 수 없는 로컬 값: `vibeLab/supabase/config.toml:123`–`:125`.

### 실기기에서 확정할 기록

- Safari Web Inspector의 네트워크 기록을 유지하고 `Google → Supabase /auth/v1/callback → 웹 /auth/callback → 최종 Location`을 수집한다. 앱 실행 시각과 대조한다. 웹 callback에 도달하고 `Location: https://vibelab.link/post/{id}`가 나온 뒤 앱이 열리면 `/post` 가설을 지지한다. callback 접근 로그 하나만으로 앱에 전달된 URL까지 확정하지 않는다. 근거 지점: `vibelab-web/apps/web/app/auth/callback/route.ts:35`, `:42`, `:53`.
- 기기의 Console/Xcode 진단에서 Universal Link의 `NSUserActivity.webpageURL` 또는 custom URL 수신값을 확인한다. 기존 로그로 부족하면 다음 진단 빌드에서 scheme·host·path만 관측하도록 제안한다. OAuth `code`, `state`, 쿠키, 토큰은 기록·공유하지 않는다. 앱 측 연결 지점: `vibeLab/preview/src/lib/deeplink.ts:94`–`:97`; native scene 연결: `vibeLab/preview/ios/VibeLab/Info.plist:70`–`:83`, `vibeLab/preview/ios/VibeLab/SceneDelegate.swift:3`–`:6`.
- 아이폰 홈 화면 복귀라면 해당 시각의 crash/termination 보고서를 확인한다. 앱 내부 홈이라면 Feed인지 LoginScreen인지 기록한다. F1의 `toUpperCase` 또는 `map` 오류가 보이면 확인된 코드 결함과 연결할 수 있다. 근거: `vibeLab/preview/src/DetailScreen.tsx:231`, `:267`; `vibeLab/preview/App.tsx:96`, `:152`.
- Universal Links Diagnostics·sysdiagnose의 `swcutil_show.txt`로 연결 상태를 확인한다. 주소창 입력만으로 판정하지 말고 Notes의 링크도 길게 눌러 비교한다. 대상: `vibeLab/preview/app.json:16`; 절차: [Apple TN3155](https://developer.apple.com/documentation/technotes/tn3155-debugging-universal-links).

### 비교 시나리오와 합격 기준

| 시나리오 | 확인할 내용 | 관련 근거 |
|---|---|---|
| 기존 설치 유지, 앱 종료·빈 상세 캐시 | 원래 댓글 로그인 경로에서 앱 실행 URL과 오류를 수집 | `vibeLab/preview/src/lib/deeplink.ts:68`; `vibeLab/preview/src/DetailScreen.tsx:48`–`:56` |
| 기존 설치 유지, 앱 실행 중·동일 작품 캐시 있음 | 캐시 유무로 상세 오류가 가려지는지 비교. 한 번 성공했다고 해결 판정하지 않음 | `vibeLab/preview/src/DetailScreen.tsx:49`–`:54` |
| 앱 로그인·로그아웃 각각 | 웹 세션과 앱 세션이 다름을 반영. 앱 로그아웃 시 Navigator 진입이 지연되는지 확인 | `vibeLab/preview/src/lib/supabase.ts:18`–`:24`; `vibeLab/preview/App.tsx:150`–`:161`; `vibelab-web/apps/web/lib/supabase/server.ts:13`–`:22` |
| `/login` 직접 진입과 `/post` 댓글에서 진입 비교 | `next=/`와 `next=/post/{id}` 차이. 후자에서만 전환되면 `/post` 가설을 지지 | `vibelab-web/apps/web/app/(auth)/GoogleButton.tsx:10`; `vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:94` |
| 기존 동의 사용자·신규 동의 사용자 | callback 직후와 consent 완료 후 모두 의도한 웹 host에서 종료 | `vibelab-web/apps/web/app/auth/callback/route.ts:45`–`:53`; `vibelab-web/apps/web/app/consent/ConsentForm.tsx:33`–`:34` |
| 앱 미설치 | OAuth·쿠키·댓글 자체의 기준선. 이것만 통과해서는 설치 사용자 문제 해결이 아님 | `vibelab-web/claudedocs/CODEX-REVIEW-REQUEST.md:8`; `vibelab-web/apps/web/app/auth/callback/route.ts:42` |
| 기존 앱 유지 + 웹 전용 host | **최우선 합격 조건:** 앱 삭제·업데이트 없이 Google 로그인부터 댓글 등록 확인까지 웹 유지 | `vibeLab/preview/app.json:16`; `vibelab-web/apps/web/app/(auth)/GoogleButton.tsx:18`; `vibelab-web/apps/web/app/auth/callback/route.ts:53` |
| 최신 CDN 확인 후 재설치 + apex | 로그인·작품 캐시 상태를 기록하며 이전 설치와 비교 | `vibeLab/preview/App.tsx:150`; `vibeLab/preview/src/DetailScreen.tsx:49`; [Apple CDN 갱신](https://developer.apple.com/documentation/technotes/tn3155-debugging-universal-links#Understand-Apples-CDN) |

**앱 삭제가 필요한가:** 원인 조사·웹 전용 host 방식에는 불필요하다. 증거 확보 후 테스트 기기의 재설치 비교만 권장한다. 근거: `vibeLab/preview/app.json:16`; `vibelab-web/apps/web/app/.well-known/apple-app-site-association/route.ts:25`; [Apple TN3155](https://developer.apple.com/documentation/technotes/tn3155-debugging-universal-links). 모든 사용자에게 재설치를 요구하는 것은 제품 수정안으로 삼지 않는다.

작업 전부터 웹의 `apps/web/tsconfig.tsbuildinfo` 수정과 요청서 untracked 상태가 있었다. 이를 유지했으며 tsbuildinfo의 작업 전·후 SHA-256은 `3a22938bc27b2dcefbe91e7dfff56221d6cf06f1d8b438f9b84e79fb2471dda8`로 동일했다. 코드·네이티브 설정·배포·OAuth 관리 설정은 변경하지 않았다.

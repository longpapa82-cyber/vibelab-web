# Design: web-auth (Phase 2)

> Plan: `../../01-plan/features/web-auth.plan.md` · Phase 0·1 인프라 재사용. 보안 최우선.
> authService 포팅 · OAuth 콜백 · 동의 게이트 · 서버경유 invoke · 세션 Context.
> 작성일: 2026-12-22

## 1. 인증 아키텍처 (세션의 이중성)

```
가입/로그인 → 쿠키 세션(@supabase/ssr) ┬→ SSR: server client (쿠키 읽기)
                                        └→ CSR: browser client (onAuthStateChange 반응성)
       둘을 쿠키로 동기화. UI 즉시반영은 클라 구독, SSR 인증은 쿠키.

Edge 호출(send-otp/verify/save-consent) → 서버경유(Route Handler/Server Action)
       → CORS 무관 + 비번·코드 브라우저 네트워크 노출 최소화(NFR-04 권장안)
```

## 2. core authService 포팅 (client 주입형)

> 앱 auth.ts 를 client 주입형으로. Apple/Google **네이티브 시트 제거**, OAuth 는 웹 전용 분리.
> `extractFunctionError` 그대로 포팅(한국어 에러 표면화).

```ts
// packages/core/src/authService.ts
import type { SupabaseClient, Session } from '@supabase/supabase-js'

export interface Consent { terms: boolean; privacy: boolean; age14: boolean; marketing: boolean }

async function extractFunctionError(error: unknown, fallback: string): Promise<Error> {
  const ctx = (error as { context?: Response })?.context
  if (ctx && typeof ctx.json === 'function') {
    try { const b = await ctx.json(); if (b?.error) return new Error(String(b.error)) } catch { /* fallback */ }
  }
  return new Error(fallback)
}

// [1단계] OTP 발송 — send-otp Edge (signup 모드)
export async function sendSignupOtp(db: SupabaseClient, email: string): Promise<void> {
  const { data, error } = await db.functions.invoke('send-otp', { body: { email, mode: 'signup' } })
  if (error) throw await extractFunctionError(error, '인증코드 발송에 실패했어요.')
  if (data?.error) throw new Error(data.error) // 409 EMAIL_EXISTS 등(FR-07)
}

// [2단계] 코드 검증 + 계정생성 + 로그인 — verify-email-code Edge → signInWithPassword
export async function verifySignupOtp(
  db: SupabaseClient, email: string, code: string, password: string, nickname: string, consent?: Consent,
): Promise<Session | null> {
  const { data, error } = await db.functions.invoke('verify-email-code', {
    body: { email, code, password, nickname, ...(consent ?? {}) },
  })
  if (error) throw await extractFunctionError(error, '인증에 실패했어요.')
  if (data?.error) throw new Error(data.error)
  // createUser 직후 auth 쓰기 전파 지연 → 짧게 재시도(앱 계승)
  for (let i = 0; i < 3; i++) {
    try { return await signIn(db, email, password) }
    catch (e) { if (i === 2) throw e; await new Promise((r) => setTimeout(r, 600)) }
  }
  return null
}

export async function signIn(db: SupabaseClient, email: string, password: string): Promise<Session | null> {
  const { data, error } = await db.auth.signInWithPassword({ email, password })
  if (error) throw error
  return data.session
}

// 동의 조회 — my_consent_status RPC. ⚠️ fail-closed(NFR-02/S02): 실패 시 throw, "동의완료" 처리 금지.
export async function needsConsent(db: SupabaseClient): Promise<boolean> {
  const { data, error } = await db.rpc('my_consent_status')
  if (error) throw error // fail-open 금지 — 호출부가 재시도 대기로 처리
  const row = Array.isArray(data) ? data[0] : data
  if (!row) return true // 프로필 행 없음(비정상) → 동의 필요
  return !(row.terms && row.privacy && row.age14)
}

// 소셜 신규 동의 저장 — save-consent Edge(서버 시각 기록)
export async function saveConsent(db: SupabaseClient, consent: Consent): Promise<void> {
  const { data, error } = await db.functions.invoke('save-consent', { body: consent })
  if (error) throw await extractFunctionError(error, '동의 저장에 실패했어요.')
  if (data?.error) throw new Error(data.error)
}

export async function signOut(db: SupabaseClient): Promise<void> {
  // scope:'local'(앱 보안 #3 계승) — auth-server 오류/네트워크 실패가 공유기기에 세션을 남기지
  // 못하게 로컬 우선 클리어. ⚠️ 반드시 server client 로 호출해야 HttpOnly 쿠키가 만료됨
  //   (browser client 는 HttpOnly 쿠키를 못 지움) → signOutAction 서버액션 경유(§7).
  const { error } = await db.auth.signOut({ scope: 'local' })
  if (error) throw error
}
```

> **analytics track 분리**: 앱은 authService 안에서 track() 호출. 웹은 track 의존을 주입하거나 호출부(컴포넌트)에서 track → core 순수성 유지. Phase 2 는 track 생략 가능(analytics 는 Phase 4 범위), 필요 시 호출부에서.

## 3. OAuth redirect flow (웹 전용 — 유일한 신규 설계)

### 3.1 로그인 시작 (Client Component)
```ts
// 브라우저 클라에서 OAuth 시작 → Google 로 리다이렉트
const supabase = createClient() // browser
await supabase.auth.signInWithOAuth({
  provider: 'google',
  options: { redirectTo: `${location.origin}/auth/callback?next=/` },
})
```

### 3.2 콜백 Route Handler (코드 교환 — NFR-01 핵심)
```ts
// apps/web/app/auth/callback/route.ts
import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  // ⚠️ 오픈 리다이렉트 방지(검증 CRITICAL-2): //evil 뿐 아니라 백슬래시(/\evil) 도 차단해야 함
  //   — 브라우저가 \ 를 / 로 정규화해 //evil 이 됨. URL origin 동일성으로 최종 검증.
  const nextParamRaw = searchParams.get('next') ?? '/'
  function safeNext(raw: string): string {
    if (!raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return '/'
    try {
      const u = new URL(raw, origin) // 상대경로를 origin 기준 해석
      if (u.origin !== origin) return '/' // off-site 면 거부
      return u.pathname + u.search // 내부 경로만
    } catch {
      return '/'
    }
  }
  const next = safeNext(nextParamRaw)

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code) // 코드→쿠키 세션(PKCE)
    if (!error) {
      // 소셜 신규 동의 게이트 — needsConsent 면 /consent 로
      const { needsConsent } = await import('@vibelab/core/authService')
      let dest = next
      try { if (await needsConsent(supabase)) dest = `/consent?next=${encodeURIComponent(next)}` }
      catch { dest = `/consent?next=${encodeURIComponent(next)}` } // fail-closed: 조회 실패도 게이트로
      return NextResponse.redirect(`${origin}${dest}`)
    }
  }
  return NextResponse.redirect(`${origin}/login?error=oauth`)
}
```

> **보안 불변식**:
> - `exchangeCodeForSession(code)` 로만 세션 생성(detectSessionInUrl=false, Phase 0 계승) — URL fragment 토큰 자동수용 차단(CSRF).
> - `next` 파라미터 오픈 리다이렉트 방지(내부 경로만).
> - needsConsent 실패도 **게이트로**(fail-closed, NFR-02) — 우회 불가.

## 4. 동의 게이트 (`/consent`) — 전역 미들웨어 게이트 (검증 CRITICAL-1)

> ⚠️ **앱 충실성(App.tsx Gate)**: 앱은 동의 게이트가 **전역 렌더 게이트** — 매 실행마다 미동의면 전체 앱 차단. 콜백에서만 거는 1차 게이트는 "제출 안 하고 직접 /로 이동" 시 우회됨(S02 PIPA 우회 클래스). → **미들웨어에서 전역 강제**로 앱 재현.

```
소셜 신규(needsConsent=true) → /consent → save-consent → 통과 → next 로
+ 미들웨어: 로그인&미동의 상태로 보호경로 접근 → /consent 강제(전역 게이트)
```

### 4.1 미들웨어 전역 동의 게이트 (middleware.ts 보강)
```ts
// middleware.ts — Phase 0 의 getUser() 뒤에 추가(이미 매 요청 호출 중이라 비용 0)
const { data: { user } } = await supabase.auth.getUser()
const path = request.nextUrl.pathname
// 게이트 면제 경로: 동의/인증 플로우 자체 + 정적
const EXEMPT = ['/consent', '/auth', '/login', '/signup']
if (user && !EXEMPT.some((p) => path.startsWith(p))) {
  try {
    const { needsConsent } = await import('@vibelab/core/authService')
    if (await needsConsent(supabase)) {
      const url = request.nextUrl.clone()
      url.pathname = '/consent'
      url.searchParams.set('next', path)
      return NextResponse.redirect(url)
    }
  } catch {
    // fail-closed: 동의 조회 실패도 게이트로(미동의 우회 금지, NFR-02/S02)
    const url = request.nextUrl.clone()
    url.pathname = '/consent'
    return NextResponse.redirect(url)
  }
}
```
> **주의**: 미들웨어 needsConsent RPC 가 매 요청 1회 추가 — 성능상 로그인 유저만, 면제경로 제외. 공개 읽기(비로그인)는 영향 0. 캐시 최적화(쿠키 플래그)는 후속.

- 약관/개인정보/14세(필수 3) + 마케팅(선택) 체크박스 — 앱 ConsentStep 계승
- 필수 3종 미체크 시 제출 불가
- 제출 → saveConsent → 성공 시 next 로 이동

## 5. 세션 Context (클라 반응성 — useAuth 단일화)

> 앱 교훈([[useauth-per-screen-resubscribe]]): 세션 구독은 **루트 1회만**. 컴포넌트는 useAuth() 공유.

```tsx
// apps/web/app/providers.tsx ('use client')
'use client'
import { createContext, useContext, useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'

const AuthCtx = createContext<{ user: User | null; loading: boolean }>({ user: null, loading: true })

export function AuthProvider({ initialUser, children }: { initialUser: User | null; children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(initialUser)
  const [loading, setLoading] = useState(false)
  useEffect(() => {
    const supabase = createClient()
    // 루트 1회 구독 — 로그인/로그아웃 즉시 UI 반영
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => setUser(session?.user ?? null))
    return () => sub.subscription.unsubscribe()
  }, [])
  return <AuthCtx.Provider value={{ user, loading }}>{children}</AuthCtx.Provider>
}
export const useAuth = () => useContext(AuthCtx)
```

```tsx
// layout.tsx — 서버에서 initialUser 주입(SSR 깜빡임 방지)
const supabase = await createClient()
const { data: { user } } = await supabase.auth.getUser()
// <AuthProvider initialUser={user}>{children}</AuthProvider>
```

> **서버 initialUser 주입**: SSR 시점 쿠키로 유저를 미리 알아 Provider 초기값으로 → 로그인 상태 UI 가 첫 페인트부터 정확(깜빡임 없음). 클라 onAuthStateChange 는 이후 변화만 반영.

## 6. 페이지 & 라우트

| 경로 | 종류 | 내용 |
|------|------|------|
| `/signup` | CSR(폼) | OTP 2단계: 이메일입력→코드발송 / 코드+비번+닉네임+동의→가입 |
| `/login` | CSR(폼) | 이메일+비번 + Google 버튼 |
| `/consent` | CSR(폼) | 소셜 신규 동의(필수3+선택1) |
| `/auth/callback` | Route Handler | OAuth 코드교환(§3.2) |

- 민감 호출(send-otp/verify/save-consent)은 **서버 액션 경유**(NFR-04): 폼 제출 → 서버 액션 → server client.functions.invoke → Edge. 비번·코드가 브라우저 네트워크 탭에 안 남고 CORS 무관.
- NavBar: useAuth()로 로그인 시 "내 프로필/로그아웃", 비로그인 시 "로그인" 표시.

## 7. 서버 액션 (민감 호출 서버경유)
```ts
// apps/web/app/(auth)/actions.ts  'use server'
export async function sendOtpAction(email: string) { /* server client → sendSignupOtp */ }
export async function verifyOtpAction(input) { /* → verifySignupOtp, 성공 시 쿠키 세션 */ }
export async function saveConsentAction(consent) { /* → saveConsent */ }
export async function signOutAction() { /* → signOut + redirect */ }
```
> signInWithPassword·verify 후 세션은 **쿠키로 저장**(server client setAll). 로그인 액션 후 `revalidatePath('/')` 또는 redirect 로 서버 컴포넌트 갱신.

## 8. 선행 외부 설정 (사용자 작업)
1. Google Cloud Console → OAuth 클라이언트 → 승인된 리디렉션 URI 에 추가:
   - `https://app.vibelab.link/auth/callback`
   - `http://localhost:3000/auth/callback` (로컬)
2. Supabase 대시보드 → Auth → URL Configuration → Redirect URLs 에 동일 추가 + Google provider 활성화 확인.
3. (CORS 서버경유 안 쓸 경우만) Edge Function ALLOWED_ORIGIN 에 app.vibelab.link — **서버경유 채택 시 불필요**.

## 9. 보안 체크리스트 (security-reviewer 대상)
- [ ] OAuth: exchangeCodeForSession만, detectSessionInUrl=false, next 오픈리다이렉트 차단(//, \\, origin 동일성)
- [ ] 동의: fail-closed(needsConsent throw→게이트), **미들웨어 전역 게이트**로 우회 불가(CRITICAL-1)
- [ ] 쿠키: HttpOnly·SameSite=Lax·Secure(@supabase/ssr 기본)
- [ ] signOut: scope:'local' + server client(서버액션)로 HttpOnly 쿠키 만료
- [ ] 민감입력(비번·코드): 서버액션 경유, **catch 핸들러에서 비번·OTP 코드 로그 금지**(NFR-03 강제)
- [ ] HTTPS/HSTS 강제 — 서버액션 비번 POST 가 평문이 되지 않도록
- [ ] extractFunctionError 신뢰경계: Edge body.error 를 그대로 표면화 — Edge 가 사용자안전 메시지 유지 전제(앱 공유 가정)
- [ ] CSRF: 서버액션은 Next 가 origin 검증, OAuth state 는 Supabase PKCE(code_verifier)가 처리

## 10. 구현 순서 (Do 체크리스트)
1. [ ] core: `authService.ts`(sendSignupOtp/verify/signIn/needsConsent/saveConsent/signOut + extractFunctionError) + barrel/exports
2. [ ] `app/providers.tsx`(AuthProvider/useAuth) + layout.tsx initialUser 주입
3. [ ] 서버 액션 `(auth)/actions.ts`(서버경유 invoke)
4. [ ] `/login` 폼(이메일+비번 + Google 버튼)
5. [ ] `/signup` 폼(OTP 2단계 + 동의)
6. [ ] `/auth/callback` Route Handler(§3.2) + `/consent` + **middleware 전역 동의 게이트(§4.1)**
7. [ ] NavBar useAuth 반영(로그인/로그아웃)
8. [ ] tsc+build + security-reviewer + 라이브 스모크
   - 가입→로그인→로그아웃, 로컬 OAuth
   - **fail-closed 테스트(DoD)**: 로그인&미동의로 비면제 경로 접근 → /consent 강제 확인
   - **오픈리다이렉트 음성 테스트**: `?next=//evil.com`·`?next=/\evil.com` 둘 다 / 로 폴백 확인

**병렬**: 1(core) 선행 → 4(로그인) ∥ 5(가입) ∥ 6(OAuth콜백). 2·3 공통 기반.

## 11. 검증 반영 (design-validator+보안, 86→go)
- ✅ CRITICAL-1: 동의 게이트를 콜백 전용→**미들웨어 전역**(앱 App.tsx Gate 재현, §4.1). 미동의 직접이동 우회 차단.
- ✅ CRITICAL-2: 오픈리다이렉트 가드에 백슬래시(`\`)·origin 동일성 검증 추가(§3.2).
- ✅ MEDIUM-2: signOut `scope:'local'`(앱 보안#3) + 서버액션 경유 쿠키만료 명시.
- ✅ §9: 비번·코드 로그금지·HSTS·extractFunctionError 신뢰경계 추가.
- ✅ §10: fail-closed·오픈리다이렉트 음성 테스트 추가.
- ✅ 확인: verifySignupOtp 재시도(3×600ms)·409 EMAIL_EXISTS·AuthProvider 단일구독·exchangeCodeForSession 단일경로·needsConsent fail-closed 전부 충실.

## 12. 다음
`/pdca do web-auth` — 순서대로 구현. OAuth 는 외부 설정(§8) 완료 후 라이브 검증.

---

## 13. 구현 완료 기록 (2026-12-22)

**Phase 2 Do 완료 — 보안 리뷰(0 CRITICAL) + 라이브 검증 통과.**

| DoD | 검증 |
|-----|------|
| OTP 가입(FR-01) | ✅ /signup 2단계 폼, send-otp Edge 라이브 검증(409 EMAIL_EXISTS 한국어 메시지 반환) |
| 로그인(FR-02) | ✅ /login 이메일+비번 서버액션 → 쿠키세션 |
| OAuth(FR-03) | ✅ /auth/callback exchangeCodeForSession + Google 버튼(외부설정 후 라이브) |
| 동의수집(FR-04) | ✅ 가입폼 필수3+선택1, verify-email-code 로 서버기록 |
| 동의게이트(FR-05) | ✅ 미들웨어 전역 게이트(앱 App.tsx Gate 재현) + 콜백 1차 게이트, fail-closed |
| 로그아웃(FR-06) | ✅ signOutAction scope:local 서버경유 쿠키만료, NavBar useAuth 반영 |
| 409 안내(FR-07) | ✅ EMAIL_EXISTS 라이브 확인 |
| 보안(NFR-01~06) | ✅ exchangeCodeForSession 단일경로, safeNext 8/8 차단, fail-closed, 서버경유 민감호출 |

**보안 리뷰 결과**: 0 CRITICAL, 2 HIGH + 2 LOW 전부 수정:
- HIGH-1: 미들웨어 env 미설정 시 fail-open → 보호경로는 fail-closed(리다이렉트), 공개경로만 통과.
- HIGH-2: saveConsentAction 서버측 getUser() 가드 추가(심층방어).
- LOW: EXEMPT 리스트 정확/하위경로 매칭(/authoring footgun 방지), ConsentForm safeNext origin 검증 harmonize.

**구현 중 발견·수정**:
- 🔑 **React 18/19 타입 충돌**: 모노레포 루트(Vite 랜딩=React18 타입) 호이스팅이 apps/web(React19) tsc 에 누수 → Context.Provider JSX 타입 에러. 해결=apps/web tsconfig 에 `typeRoots:["./node_modules/@types"]` + react/react-dom paths 핀(단일 버전 강제). 지속적 해법.
- safeNext 오픈리다이렉트 가드 8/8 단위테스트 통과(//evil·백슬래시·탭트릭·절대URL·스킴 차단).
- send-otp Edge 웹 anon key 로 라이브 호출 성공=백엔드 재사용 전략 검증.

**생성 파일**: core/authService.ts, apps/web(providers.tsx, (auth)/actions.ts+auth.css, login/, signup/+validation.ts, consent/, auth/callback/route.ts), middleware.ts(전역 동의게이트), NavBar(로그인상태), layout.tsx(initialUser 주입).

**미착수(의도된)**: Google OAuth 라이브 검증=외부설정(§8) 후. Apple 로그인=후속. 비번정책(validatePassword)=기본 min-6, 강화는 사용자 결정 대기.
**선행 외부설정(§8)**: Google Cloud Console + Supabase 대시보드 redirect URI 등록 필요(OAuth 라이브용).

# Design: web-foundation (Phase 0)

> Plan: `../../01-plan/features/web-foundation.plan.md`
> "어떻게" — 모노레포 구조, @supabase/ssr 3-클라이언트, core 포팅 리팩터, 토큰 이식.
> 작성일: 2026-12-22

## 1. 아키텍처 개요

```
app.vibelab.link (Vercel, Next.js 15 App Router)
         │  HTTP-only 쿠키 세션
         ▼
   middleware.ts ──(매 요청 getUser로 토큰 갱신)
         │
   ┌─────┴──────────────────────────┐
   │ Server Component / Route Handler│  createServerClient(쿠키)
   │ Client Component                │  createBrowserClient(인메모리)
   └─────┬──────────────────────────┘
         │  packages/core (주입된 client 사용)
         ▼
   Supabase (ugnidrddovpsykhenczb) — 앱·관리콘솔과 공유, 불변
```

## 2. 모노레포 파일 구조 (pnpm workspace)

```
vibelab-web/
├── pnpm-workspace.yaml              # ★ packages/*, apps/* 선언
├── package.json                     # workspace root
├── apps/
│   ├── landing/                     # 기존 Vite 랜딩 (이동, 변경 없음) — 선택적
│   └── web/                         # ★ Next.js 15 웹앱
│       ├── package.json
│       ├── next.config.ts
│       ├── middleware.ts            # @supabase/ssr 세션 리프레시
│       ├── app/
│       │   ├── layout.tsx           # 토큰 CSS import, html lang=ko
│       │   ├── page.tsx             # 홈 (Phase0: 스모크, Phase1: 피드)
│       │   ├── health/page.tsx     # 세션 유무 표시 (FR-05)
│       │   └── globals.css          # @import ui-tokens
│       └── lib/supabase/
│           ├── server.ts            # createServerClient (쿠키)
│           └── client.ts            # createBrowserClient (인메모리)
├── packages/
│   ├── core/                        # ★ 앱 lib 순수 로직 (RN/expo import 제거)
│   │   ├── package.json             # name: @vibelab/core
│   │   ├── src/
│   │   │   ├── types.ts             # Post, Comment, Profile DTO
│   │   │   ├── mappers.ts           # RawPost→Post (Date.now 분리)
│   │   │   ├── validation.ts        # normalizeTags 등 (그대로 포팅)
│   │   │   ├── postService.ts       # client 주입형으로 리팩터
│   │   │   └── select.ts            # SELECT 상수 (조인 우회 SSOT)
│   │   └── tsconfig.json
│   └── ui-tokens/                   # ★ 디자인 토큰 SSOT
│       ├── package.json             # name: @vibelab/ui-tokens
│       └── tokens.css               # 앱 theme.light + 기존 tokens.css 병합
```

> `apps/landing` 이동은 선택 — 리스크 최소화 위해 Phase 0에서는 기존 CF Pages 랜딩 그대로 두고 `apps/web`만 신설. 랜딩 흡수는 후속 결정.

## 3. @supabase/ssr 3-클라이언트 (FR-01~03)

### 3.1 server.ts (Server Component / Route Handler / Server Action)

```ts
// apps/web/lib/supabase/server.ts
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

export async function createClient() {
  const cookieStore = await cookies()
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (list) => {
          try {
            list.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options))
          } catch {
            // Server Component에서 set 호출 시 무시 (middleware가 갱신 담당)
          }
        },
      },
      auth: { detectSessionInUrl: false, flowType: 'pkce' }, // NFR-02 계승
    },
  )
}
```

### 3.2 client.ts (Client Component)

```ts
// apps/web/lib/supabase/client.ts
import { createBrowserClient } from '@supabase/ssr'

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { detectSessionInUrl: false, flowType: 'pkce' } },
  )
}
```

### 3.3 middleware.ts (세션 리프레시 — 세션 만료 1위 원인 방지)

```ts
// apps/web/middleware.ts
import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request })
  const supabase = createServerClient(URL, ANON_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => list.forEach(({ name, value, options }) =>
        response.cookies.set(name, value, options)),
    },
    auth: { detectSessionInUrl: false, flowType: 'pkce' }, // NFR-02 일관성 (3클라 모두 동일)
  })
  await supabase.auth.getUser()   // 토큰 자동 갱신
  return response
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|webp)$).*)'],
}
```

**설계 결정 근거**: 공식 문서는 Server Component `set` 실패를 try/catch로 무시하고 middleware가 쿠키 쓰기를 전담하도록 권장. getUser()는 토큰 검증+갱신을 동시에 수행하므로 getSession()보다 안전.

## 3.4 package exports 배선 (CRITICAL — 검증 반영)

`@vibelab/core/postService` 서브패스 import가 해결되려면 **exports map + 소스직접소비 + transpilePackages** 3종이 필요. 누락 시 day-one 빌드 실패 + `tsc --noEmit` 실패(NFR-04).

```jsonc
// packages/core/package.json — 소스 직접 소비(빌드 스텝 없음), Next가 트랜스파일
{
  "name": "@vibelab/core",
  "type": "module",
  "exports": {
    ".": "./src/index.ts",
    "./postService": "./src/postService.ts",
    "./types": "./src/types.ts",
    "./validation": "./src/validation.ts",
    "./mappers": "./src/mappers.ts",
    "./select": "./src/select.ts"
  },
  "peerDependencies": { "@supabase/supabase-js": "^2" }
}
```

```ts
// apps/web/next.config.ts
const nextConfig = { transpilePackages: ['@vibelab/core', '@vibelab/ui-tokens'] }
export default nextConfig
```

> 결정: **소스 직접 소비**(dist 빌드 스텝 없음). 모노레포 내부 패키지라 Next의 transpilePackages가 TS를 직접 처리 → 빌드 파이프라인 단순화, 앱↔웹 동기화 즉시성↑.

## 4. core 포팅 — 핵심 리팩터: client 주입 (FR-04, NFR-03)

### 문제
앱의 `postService.ts`는 `import { supabase } from './supabase'` 전역 싱글톤에 결합. SSR은 요청마다 다른 쿠키 세션이 필요 → 싱글톤 불가.

### 해법: 함수에 client를 주입

```ts
// packages/core/src/select.ts — 조인 우회 SSOT (앱 postService.ts:84 그대로)
export const POST_SELECT = `
  id, author_id, post_type, title, description, link_url, thumbnail_url, tags,
  like_count, comment_count, created_at, status,
  author:profiles!posts_author_id_fkey ( nickname, avatar_url )
` as const

// packages/core/src/postService.ts
import type { SupabaseClient } from '@supabase/supabase-js'
import { POST_SELECT } from './select'
import { toPost } from './mappers'

export const PAGE_SIZE = 24  // 앱 postService.PAGE_SIZE 계승

// 복합 키셋 커서 (created_at, id) — created_at만 쓰면 동일 시각 행이 경계에서 누락(앱 버그 #13 회귀 방지).
// 커서 포맷 "<created_at>|<id>". nextCursor === null → 마지막 페이지.
export async function listPage(
  db: SupabaseClient,              // ★ 주입 — server든 browser든
  cursor: string | null = null,
): Promise<{ items: Post[]; nextCursor: string | null }> {
  let q = db.from('posts').select(POST_SELECT)
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })        // 안정 정렬 tiebreaker
    .limit(PAGE_SIZE)
  if (cursor) {
    const [cTime, cId] = cursor.split('|')
    if (cId) q = q.or(`created_at.lt.${cTime},and(created_at.eq.${cTime},id.lt.${cId})`)
    else q = q.lt('created_at', cTime)         // 구 포맷 호환
  }
  const { data, error } = await q
  if (error) throw error
  const rows = (data ?? []) as unknown as RawPost[]
  const items = rows.map(toPost)               // 시각계산 분리(ago/score는 클라)
  const last = rows[rows.length - 1]
  const nextCursor = rows.length === PAGE_SIZE ? `${last.created_at}|${last.id}` : null
  return { items, nextCursor }
}
```

> **Phase 0 범위 주의**: `fetchVotedIds`(내 좋아요 여부)는 **인증 세션 필요** → Phase 3로 분리. Phase 0의 `listPage`는 `voted` 없이 읽기만(공개 anon). `toPost`도 `voted` 인자 제거 버전으로 포팅하고, Phase 3에서 오버로드 추가.
```

### Date.now() hydration 안전화

```ts
// packages/core/src/mappers.ts
// 시각 비의존 매핑만 — ago/score는 클라이언트에서 계산
export function toPost(raw: RawPost): Post {
  return {
    id: raw.id, type: raw.post_type, title: raw.title,
    tagline: raw.description ?? '', maker: raw.author?.nickname ?? '(알 수 없음)',
    makerImg: raw.author?.avatar_url ?? '', img: raw.thumbnail_url ?? null,
    votes: raw.like_count, comments: raw.comment_count,
    tags: normalizeTags(raw.tags), link: raw.link_url, authorId: raw.author_id,
    createdAt: raw.created_at,     // 원본 timestamp만 — ago는 클라에서 파생
  }
}
// ago/score는 usePostDisplay(client hook)에서 Date.now()로 계산 → SSR mismatch 방지
```

**포팅 시 제거 대상**: `react-native`, `expo-*` import, `Platform.OS` 분기, `haptics`/`upload`(네이티브) 의존. Phase 0에서는 **읽기 함수(listPage, getById)만** 포팅; 쓰기/업로드는 Phase 3.

## 5. 토큰 이식 (FR-06)

> **SSOT 결정(2026-12-22)**: **현재 앱 `theme.tsx`의 `light` 팔레트가 SSOT.**
> ⚠️ 기존 `vibelab-web/src/styles/tokens.css`는 앱의 *이전* 디자인 미러(bg `#F6F7FB`, ink `#121419`, like `#F43F6B`)로, 앱이 그 후 "쿨화이트 미니멀"로 업데이트되며 **divergent 상태**. 아래 값은 현재 앱 `theme.tsx` 기준으로 정정함(검증기 CRITICAL 반영). 랜딩 tokens.css 정합은 Phase 5 디자인 QA에서 일괄.

| 토큰 | 현재 앱 theme.light (SSOT) | 구 tokens.css (divergent) |
|------|---------------------------|---------------------------|
| bg | `#FCFCFD` | `#F6F7FB` |
| ink | `#0B1220` | `#121419` |
| ink-soft(dim) | `#667085` | `#4F5765` |
| like | `#E5484D` | `#F43F6B` |
| accent | `#6366F1` | `#6366F1` (동일) |

공통 구조(인디고 악센트 하나·hairline 보더·clamp 타이포)는 유지하되 **색 값만 앱 theme.light로 정정**.

```css
/* packages/ui-tokens/tokens.css */
:root {
  --color-bg: #FCFCFD;        /* theme.light.bg */
  --color-surface: #FFFFFF;
  --color-sunk: #F2F4F7;
  --color-ink: #0B1220;       /* 딥네이비 헤딩 */
  --color-ink-soft: #667085;
  --color-ink-faint: #98A2B3;
  --color-accent: #6366F1;    /* 인디고 하나 */
  --color-accent-wash: #EEF0FE;
  --color-like: #E5484D;
  --color-border: #EAECF0;    /* hairline */
  --color-border-hi: #D0D5DD;
  --glass-tint: rgba(255,255,255,0.7);
  --glass-border: rgba(11,18,32,0.06);
  --glass-blur: 20px;
  /* elevation: hairline 우선, 그림자 옅게 (Stripe/Linear 방식) */
  --shadow-e1: 0 1px 6px rgba(11,18,32,0.03);
  --shadow-e2: 0 4px 12px rgba(11,18,32,0.05);
  --shadow-e3: 0 8px 20px rgba(11,18,32,0.08);
  --rank-1: #C8921C; --rank-2: #8A93A3; --rank-3: #A66A3A;
  /* 타이포/스페이싱은 기존 tokens.css clamp 값 유지 */
}
```

> 기존 `vibelab-web/src/styles/tokens.css`의 clamp 타이포·스페이싱·모션 토큰은 그대로 가져오고, 색만 앱 `theme.light` 기준으로 정합.

## 6. 스모크 검증 (`/health`, FR-05, DoD)

```tsx
// apps/web/app/health/page.tsx  (Server Component)
import { createClient } from '@/lib/supabase/server'
import { listPage } from '@vibelab/core/postService'

export default async function Health() {
  const db = await createClient()
  const { data: { user } } = await db.auth.getUser()
  const { items } = await listPage(db)   // 새 시그니처: {items, nextCursor} (anon 조인 우회 실증)
  return (
    <main style={{ fontFamily: 'monospace', padding: 24 }}>
      <h1>web-foundation health</h1>
      <p>session: {user ? `✅ ${user.id}` : '❌ anonymous'}</p>
      <p>anon join read: {items.length} posts ({items[0]?.maker ?? '—'})</p>
    </main>
  )
}
```

→ 이 한 페이지가 DoD 4개를 동시 증명: SSR 세션 인식(FR-01), 쿠키 동작(NFR-01), core 주입(FR-04), 조인 우회(NFR-03).

## 7. 환경변수

| 변수 | 위치 | 비고 |
|------|------|------|
| `NEXT_PUBLIC_SUPABASE_URL` | Vercel env + `.env.local` | 앱과 동일 프로젝트 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Vercel env + `.env.local` | RLS 보호, 공개 안전 |

> service_role 키는 **웹에 두지 않음** — 모든 특권 작업은 기존 Edge Functions(admin-api 등) 경유.

**env 가드 (앱 버그 #12 계승)**: 빈 문자열 전달 시 `createClient`가 throw. 공유 상수로 trim+검증:

```ts
// apps/web/lib/supabase/env.ts
const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
if (!url || !key) throw new Error('Supabase env missing — set NEXT_PUBLIC_SUPABASE_URL/ANON_KEY')
export const SUPABASE_URL = url
export const SUPABASE_ANON_KEY = key
```

→ `server.ts`·`client.ts`·`middleware.ts` 모두 이 상수 사용(`!` bare assertion 금지). `.env.example` 커밋으로 온보딩 명시.

## 8. 구현 순서 (Do 체크리스트)

1. [ ] pnpm workspace 루트 + `pnpm-workspace.yaml`
2. [ ] `packages/ui-tokens` (tokens.css) — 독립, 선착수 가능
3. [ ] `packages/core` 스캐폴드 + `types.ts`·`select.ts`·`validation.ts`·`mappers.ts`·`postService.listPage` + `index.ts`(barrel, exports `"."` 대상)
4. [ ] `apps/web` Next.js 15 스캐폴드 (`create-next-app`)
5. [ ] `lib/supabase/{server,client}.ts` + `middleware.ts`
6. [ ] `app/layout.tsx`에 토큰 import, `app/health/page.tsx`
7. [ ] `.env.local` 세팅 → 로컬 `/health` 검증
8. [ ] Vercel 프로젝트 + `app.vibelab.link` DNS + env → 배포 검증
9. [ ] `tsc --noEmit` 통과 (NFR-04)

**병렬**: 2(토큰) ∥ 3(core) ∥ 4~5(Next 인프라) 독립 → 6에서 합류.

## 9. 다음 단계

`/pdca do web-foundation` — 위 순서로 구현 착수.
의존 설치: `pnpm add @supabase/ssr @supabase/supabase-js` (apps/web), `@tanstack/react-query`(Phase1 대비).

---

## 10. 구현 완료 기록 (2026-12-22)

**Phase 0 Do 완료 — 라이브 스모크 검증 통과.**

| DoD | 검증 결과 |
|-----|-----------|
| SSR 세션 인식 (FR-01) | ✅ `/health` 응답 `session: ❌ anonymous` (쿠키 없을 때 정확 판정) |
| 쿠키 인증 (NFR-01) | ✅ @supabase/ssr createServerClient 쿠키 어댑터 |
| core 주입 (FR-04) | ✅ `listPage(db)` 서버 클라 주입 실행 |
| anon 조인 우회 (NFR-03) | ✅ `anon join read: 8 posts ("longpapa82")` — profiles 직접 SELECT 없이 FK 조인으로 실데이터 |
| 토큰 로드 (FR-06) | ✅ accent/like CSS 변수 렌더 |
| 타입 안전 (NFR-04) | ✅ `tsc --noEmit` 통과, `next build` 성공 |

**구현 중 발견·수정**:
- 🔑 Next 함정: `app/_health`는 **private folder**(라우트 제외) → `app/health`로 수정. 설계 문서의 `/_health` 표기도 전부 `/health`로 정정.
- strict 모드 implicit-any: setAll 콜백에 `CookieToSet[]` 명시 타입 추가(server.ts·middleware.ts).
- middleware는 Edge 런타임이라 env.ts throw 가드 대신 인라인 패스스루 가드 사용.
- `.gitignore` 강화: `.env` 는 `.env.local` 미커버 → `.env.local`·`.next/`·monorepo node_modules 추가(시크릿 커밋 방지).

**생성 파일**: pnpm-workspace.yaml, packages/ui-tokens(tokens.css+pkg), packages/core(src 6파일+pkg+tsconfig), apps/web(middleware+next.config+tsconfig+lib/supabase 3+app 4파일+.env.example).

**미착수(의도된 후속)**: Vercel 배포·app.vibelab.link DNS(§8 step 8)는 외부 설정으로 사용자 작업 필요. Google OAuth redirect URI 등록은 Phase 2 선행.

## 11. 다음 단계
`/pdca do web-foundation` 완료 → Phase 1(읽기 경로) 착수 가능. 또는 Vercel 배포로 Phase 0 완전 종료.

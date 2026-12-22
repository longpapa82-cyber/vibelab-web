# Design: read-paths (Phase 1)

> Plan: `../../01-plan/features/read-paths.plan.md` · Phase 0 인프라 재사용.
> 라우트별 렌더전략 · core 읽기함수 · SEO 이식 · PostCard.
> 작성일: 2026-12-22

## 1. 라우트 → 렌더 전략

| 라우트 | 파일 | 전략 | core 함수 | 근거 |
|--------|------|------|-----------|------|
| `/` | `app/page.tsx` | SSR 초기 + CSR 무한스크롤 | `listPage(db, cursor)` | 첫페인트 SEO + 이후 react-query |
| `/post/[id]` | `app/post/[id]/page.tsx` | **ISR** revalidate 60 | `getById`, `listComments` | SEO·바이럴 공유, 콘텐츠 변동 |
| `/u/[id]` | `app/u/[id]/page.tsx` | **ISR** revalidate 60 | `getProfileById`, `listByAuthor` | SEO·메이커 공유 |
| `/explore` | `app/explore/page.tsx` | SSR + 탭 CSR | `rankings(period)`, `listPage` | 랭킹/최신 |
| `/search` | `app/search/page.tsx` | CSR | `search(db, term)` | 인터랙티브, SEO 불요 |

## 2. core 읽기함수 확장 (client 주입형, anon, viewerId 없음)

> Phase 0의 `listPage`/`getById` 패턴 계승. **Phase 1은 viewerId 생략**(voted/saved 없음) — Phase 3에서 선택적 viewerId 오버로드 추가.

```ts
// packages/core/src/postService.ts (추가)
export async function getById(db, id): Promise<Post | null>          // 이미 Phase0 존재
export async function rankings(db, period: 'daily'|'weekly'|'all'): Promise<Post[]>
export async function listByAuthor(db, authorId): Promise<Post[]>    // LIST_CAP=200
export async function search(db, term: string): Promise<Post[]>      // 제목·설명·태그

// rankings: rankings→posts FK 조인 + status==='active' 필터(앱 postService.ts:177 계승)
//   .select(`rank, post:posts!rankings_post_id_fkey ( ${POST_SELECT} )`)
//   .eq('period', period).order('rank').limit(100)
//   → post=null(삭제) 및 non-active 제외 후 toPost

// search: PostgREST .or() 인젝션 가드 — 아래 verbatim 이식(절대 패러프레이즈 금지, 검증 MEDIUM)
```

### search() 인젝션 가드 — verbatim (앱 postService.ts:228-256, 보안 #14/#34)

```ts
export async function search(db: SupabaseClient, term: string): Promise<Post[]> {
  const t = term.trim()
  if (!t) return []
  // PostgREST .or() 논리식에 값을 그대로 넣으면 쉼표·괄호가 문법으로 해석됨(#14).
  // LIKE 메타문자 제거 후 값 전체를 따옴표로 감싸고 "·\ 를 escape.
  const like = `%${t.replace(/[%_]/g, '')}%`
  const quoted = '"' + like.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"'
  // 태그(#34): tags 는 text[] → ilike 불가, cs(배열 포함)로 정확 매칭. 소문자 저장.
  //   메타문자/구분자 제거(태그는 영숫자+한글). 값 없으면 태그 절 생략.
  const tagVal = t.toLowerCase().replace(/[^a-z0-9가-힣]/g, '')
  const tagClause = tagVal ? `,tags.cs.{${tagVal}}` : ''
  const { data, error } = await db.from('posts').select(POST_SELECT).eq('status', 'active')
    .or(`title.ilike.${quoted},description.ilike.${quoted}${tagClause}`)
    .order('created_at', { ascending: false }).limit(50)
  if (error) throw error
  return ((data ?? []) as unknown as RawPost[]).map(toPost)
}
```

```ts
// packages/core/src/commentService.ts (신규 — 읽기만)
import { COMMENT_SELECT } from './select'
import { toComment } from './mappers'
export async function listComments(db, postId: string): Promise<Comment[]> {
  const { data, error } = await db.from('comments').select(COMMENT_SELECT)
    .eq('post_id', postId).order('created_at', { ascending: false }).limit(200)
  if (error) throw error
  return (data ?? []).map((r) => toComment(r as unknown as RawComment))
}
```

```ts
// packages/core/src/select.ts — 프로필 전용 조인(bio 포함)
// ✅ 정정(검증 반영): bio 는 RLS 로 막힌 게 아니라 POST_SELECT 가 안 가져올 뿐.
//   기존 generate-profile-pages.mjs:277 이 posts→profiles 조인으로 bio 를 함께 읽는다.
export const PROFILE_POST_SELECT = `
  id, author_id, post_type, title, description, link_url, thumbnail_url, tags,
  like_count, comment_count, created_at, status,
  author:profiles!posts_author_id_fkey ( nickname, avatar_url, bio )
` as const

// packages/core/src/profileService.ts (신규 — anon 조인 우회)
// ⚠️ profiles 직접 SELECT 42501. 프로필 기본정보는 posts→profiles 조인의 author 에서 추출.
//   작품 0개인 프로필은 조인으로 안 잡힘 → Phase 1 범위에선 "작품 있는 메이커"만 공개(기존 정적 생성기와 동일).
export async function getProfileByAuthorPosts(db, authorId): Promise<{
  id: string; nickname: string; avatarUrl: string | null; bio: string | null; posts: Post[]
} | null> {
  // PROFILE_POST_SELECT 로 조회(author 에 bio 포함) → 최신순, LIST_CAP 상한
  const { data, error } = await db.from('posts').select(PROFILE_POST_SELECT)
    .eq('author_id', authorId).eq('status', 'active')
    .order('created_at', { ascending: false }).limit(200)
  if (error) throw error
  const rows = (data ?? []) as unknown as (RawPost & { author: { nickname: string; avatar_url: string|null; bio: string|null } | null })[]
  if (rows.length === 0) return null               // 작품 없으면 공개 페이지 없음(기존과 동일)
  const a = rows[0].author
  return {
    id: authorId,
    nickname: a?.nickname ?? '(알 수 없음)',
    avatarUrl: a?.avatar_url ?? null,
    bio: a?.bio ?? null,                            // ✅ bio 조인으로 확보(SEO 설명에 사용)
    posts: rows.map(toPost),
  }
}
```

> **설계 결정(기존 정적 생성기 계승)**: anon은 profiles 직접 못 읽으므로 `/u/[id]` 프로필은 **작품이 1개 이상 있는 메이커만** 공개(작성자 정보를 posts 조인의 author 에서 추출). **bio 포함**(기존 generate-profile-pages.mjs 와 동일하게 조인으로 확보 — Phase 1 SEO 설명에 사용).

## 3. SEO 유틸 이식 (재작성 금지 — 기존 생성기에서 가져옴)

```ts
// packages/core/src/seo.ts — 기존 scripts/generate-post-pages.mjs 함수 포팅
export function clip(s: unknown, n = 160): string      // OG description 160자
export function safeUrl(raw: unknown): string | null   // http(s)만, javascript:/data: 차단
export function safeJsonLd(v: unknown): string         // JSON-LD </script>·U+2028/2029 방어
// ⚠️ safeJsonLd 정규식에 U+2028 직접문자 금지(TS1161) —   이스케이프 사용. [[js-u2028-regex-literal-ts1161]]
```

`esc()`(HTML 이스케이프)는 **이식 불필요** — Next `generateMetadata` 객체·JSX가 자동 이스케이프. JSON-LD만 `safeJsonLd` 필요(dangerouslySetInnerHTML).

### generateMetadata 패턴 (`/post/[id]`)

```tsx
export async function generateMetadata({ params }): Promise<Metadata> {
  const db = await createClient()
  const post = await getById(db, (await params).id)
  if (!post) return { title: 'VibeLab' }
  const desc = clip(post.tagline || `${post.maker}님의 작품`)
  const ogImg = safeUrl(post.img) ?? `${ORIGIN}/assets/og-banner.jpg`
  return {
    title: `${post.title} — VibeLab`,
    description: desc,
    openGraph: { title: post.title, description: desc, images: [ogImg], type: 'article' },
    twitter: { card: 'summary_large_image', title: post.title, images: [ogImg] },
    other: { 'apple-itunes-app': 'app-id=6841915325' }, // Smart App Banner
    alternates: { canonical: `${ORIGIN}/post/${post.id}` },
  }
}
```

### JSON-LD (본문 내 script)

```tsx
<script type="application/ld+json"
  dangerouslySetInnerHTML={{ __html: safeJsonLd({
    '@context': 'https://schema.org', '@type': 'CreativeWork',
    name: post.title, description: post.tagline,
    creator: { '@type': 'Person', name: post.maker },
    url: `${ORIGIN}/post/${post.id}`,
  }) }} />
```

### generateMetadata + JSON-LD (`/u/[id]`) — FR-06 프로필분 (검증 C1 반영)

```tsx
export async function generateMetadata({ params }): Promise<Metadata> {
  const db = await createClient()
  const p = await getProfileByAuthorPosts(db, (await params).id)
  if (!p) return { title: 'VibeLab' }
  const desc = clip(p.bio || `${p.nickname}님의 바이브코딩 작품 ${p.posts.length}개`)
  const ogImg = safeUrl(p.posts[0]?.img) ?? `${ORIGIN}/assets/og-banner.jpg` // 대표작 썸네일
  return {
    title: `${p.nickname} — VibeLab`,
    description: desc,
    openGraph: { title: p.nickname, description: desc, images: [ogImg], type: 'profile' },
    twitter: { card: 'summary_large_image', title: p.nickname, images: [ogImg] },
    other: { 'apple-itunes-app': 'app-id=6841915325' },
    alternates: { canonical: `${ORIGIN}/u/${p.id}` },
  }
}
```

```tsx
// ProfilePage + Person JSON-LD (기존 생성기 계승)
<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd({
  '@context': 'https://schema.org', '@type': 'ProfilePage',
  mainEntity: { '@type': 'Person', name: p.nickname, description: p.bio ?? undefined,
    url: `${ORIGIN}/u/${p.id}` },
}) }} />
```

## 4. 시각 파생 클라 훅 (NFR-02 — hydration 안전)

```ts
// apps/web/lib/usePostDisplay.ts  ('use client')
// createdAt → ago("3h"/"2d"). 서버가 아닌 클라에서 Date.now() → SSR mismatch 방지.
export function ago(createdAt: string): string { /* 앱 agoFrom 계승 */ }
// PostCard 에서 suppressHydrationWarning 또는 마운트 후 setState 로 적용.
```

## 5. PostCard & 그리드 (공통 UI)

```
components/
├── PostCard.tsx        # 썸네일(없으면 브랜드 플레이스홀더)·제목·메이커·votes/comments·tags
├── PostGrid.tsx        # 2열 반응형(앱 ExploreGrid 감각), 320~1440 브레이크포인트
└── post-card.css       # 토큰 기반(glass/hairline/radius)
```

- 썸네일: `thumbnail_url` → `next/image`(또는 `<img loading=lazy>`), **없으면 null → 브랜드 플레이스홀더**(가짜 사진 금지, 앱 규칙 계승)
- makerImg 없으면 이니셜 아바타(외부 요청 금지)
- 디자인 품질 룰: hairline 보더·glass 표면·스케일 대비·hover 상태(템플릿 탈피)

## 6. next.config 이미지 도메인

```ts
// Supabase storage 썸네일 외부 로드 허용
images: { remotePatterns: [{ protocol: 'https', hostname: 'ugnidrddovpsykhenczb.supabase.co' }] }
```

## 7. 404 처리 + 동작 변경 명시 (검증 C2)

`getById`/`getProfileByAuthorPosts` 가 null → Next `notFound()` → `not-found.tsx`.

> ⚠️ **동작 변경(C2)**: `getById`는 `status='active'` 만 반환 → **hidden/removed 작품은 404**. 기존 빌드타임 정적 `/post/{id}` 는 생성 시점 active 였던 작품의 HTML 이 남아(stale) 삭제 후에도 열렸으나, ISR 전환으로 **삭제·숨김 즉시 404** 가 된다(의도된 개선 — 모더레이션 반영 즉시성). 삭제된 작품 공유 링크는 404 랜딩(앱 유도 CTA 포함)로 처리.

## 7.1 sitemap 연속성 (검증 C3 — Plan DoD 였으나 설계 누락분)

기존 정적 빌드는 `scripts/build-sitemap.mjs` 가 `dist/post/*`·`dist/u/*` 디렉토리를 스캔해 sitemap 생성. ISR 전환 후엔 디렉토리가 없으므로 **Next 동적 sitemap** 으로 대체:

```ts
// apps/web/app/sitemap.ts — Next MetadataRoute.Sitemap
import type { MetadataRoute } from 'next'
export const revalidate = 3600
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const db = await createClient()
  const { items } = await listPage(db)   // 최신분 — 필요 시 다중 페이지 순회로 확대
  const posts = items.map((p) => ({ url: `${ORIGIN}/post/${p.id}`,
    lastModified: p.createdAt, changeFrequency: 'daily' as const, priority: 0.8 }))
  // 메이커: 작품에서 distinct author_id → /u/{id}
  const makers = [...new Set(items.map((p) => p.authorId))].map((id) => ({
    url: `${ORIGIN}/u/${id}`, changeFrequency: 'weekly' as const, priority: 0.7 }))
  return [{ url: ORIGIN, priority: 1.0, changeFrequency: 'weekly' }, ...posts, ...makers]
}
```

> **URL 호환**: 경로 스킴 `/post/{id}`·`/u/{id}` 동일 유지 → 기존 색인·공유 링크 무손상(Plan DoD). 랜딩(vibelab.link)의 기존 정적 sitemap 과 웹앱(app.vibelab.link) sitemap 은 도메인이 달라 독립. 대규모 작품 시 sitemap index 분할은 후속.

## 8. 구현 순서 (Do 체크리스트)
1. [ ] core: `seo.ts`(clip/safeUrl/safeJsonLd), `commentService.ts`, `profileService.ts`
2. [ ] core: `postService` 확장(rankings/listByAuthor/search) + COMMENT_SELECT(이미 select.ts 존재)
3. [ ] `components/PostCard`·`PostGrid` + css, `lib/usePostDisplay.ts`
4. [ ] `/post/[id]` ISR + generateMetadata + JSON-LD + 댓글 (P0)
5. [ ] `/u/[id]` ISR + generateMetadata + 작품그리드 (P0)
6. [ ] `/` 피드 SSR + 무한스크롤(react-query 또는 서버액션 더보기)
7. [ ] `/explore` 랭킹탭 + `/search`
8. [ ] next.config images remotePatterns, `not-found.tsx`, `app/sitemap.ts`(§7.1)
9. [ ] `tsc`+`build`+라이브 스모크(각 라우트 실데이터·view-source SEO 확인: /post /u 메타·JSON-LD·Smart App Banner)

**병렬**: 1~2(core) 선행 → 4(상세) ∥ 5(프로필) ∥ 6(피드) ∥ 7(탐색/검색).

## 9. 검증 반영 (design-validator, 88→go)
- ✅ C1: `/u/[id]` generateMetadata + ProfilePage/Person JSON-LD 추가(§3).
- ✅ C2: `getById` non-active 404 동작 변경 명시(§7).
- ✅ C3: sitemap 연속성 `app/sitemap.ts` 설계(§7.1), /post /u URL 호환 유지.
- ✅ 정정: bio 는 RLS 아닌 POST_SELECT 미포함 탓 → PROFILE_POST_SELECT 로 조인 확보(§2).
- ✅ search 인젝션 가드 verbatim 이식(§2) — 패러프레이즈 금지.
- ✅ 확인: rankings(L177)·listByAuthor(L207)·cursor·COMMENT_SELECT(Phase0 select.ts L15) 충실.

## 10. 다음
`/pdca do read-paths` — 순서대로 구현. react-query 도입 여부는 무한스크롤 설계 시 결정(서버액션 "더보기"로 경량 시작 가능).

---

## 11. 구현 완료 기록 (2026-12-22)

**Phase 1 Do 완료 — 라이브 스모크 검증 통과(production 서버).**

| DoD | 검증 결과 |
|-----|-----------|
| 피드 SSR (FR-01) | ✅ `/` 8개 post card SSR + IntersectionObserver 무한스크롤(서버액션) |
| 작품 상세 ISR (FR-02) | ✅ `/post/{id}` `<title>숏킷 — VibeLab`·CreativeWork JSON-LD·Smart App Banner·댓글 |
| 프로필 ISR (FR-03) | ✅ `/u/{id}` `<title>longpapa82 — VibeLab`·ProfilePage JSON-LD·og:type=profile·작품그리드 |
| 탐색 (FR-04) | ✅ `/explore` 최신/오늘/이번주/전체 탭, 최신 8카드 |
| 검색 (FR-05) | ✅ `/search` 디바운스 CSR, noindex |
| SEO (FR-06) | ✅ view-source: OG·Twitter·JSON-LD·canonical·apple-itunes-app 전부 포함 |
| 404 (FR-07) | ✅ 가짜 id → 404 + 앱 유도 CTA |
| sitemap (C3) | ✅ `/sitemap.xml` 11 URL(home+explore+posts+makers), `/post`·`/u` 스킴 호환 |
| 품질 (NFR-06) | ✅ tsc 통과, next build 7라우트, First Load JS 103~108kB(<150kB 예산) |

**구현 중 발견·수정**:
- 🔑 **rankings 테이블 비어있음**(anon curl `[]` 확인): compute-rankings cron 미산출 상태. explore 초기 탭을 'daily 랭킹'→'최신 listPage'로 변경(항상 채워짐), 랭킹 빈 탭은 "최신 확인" 안내. 코드는 건전, 데이터 공백 대응.
- JSON-LD `dangerouslySetInnerHTML`는 safeJsonLd(컨텍스트 이스케이프)로 방어 — HTML 아닌 데이터라 DOMPurify 부적합(보안 훅 경고는 패턴상 안전).
- react-query 미도입 — 서버액션 기반 경량 무한스크롤/탭(번들 절감 효과).

**생성 파일**: core(seo.ts·commentService.ts·profileService.ts + postService rankings/listByAuthor/search + PROFILE_POST_SELECT), web(components: PostCard·Feed·NavBar + css / lib: site.ts·usePostDisplay.ts / app: actions.ts·post/[id]·u/[id]·explore·search·not-found·sitemap).

**미착수(의도된 후속)**: 좋아요/저장/댓글쓰기/팔로우(인증 필요)=Phase 3. 로그인 시 voted/saved 표시=Phase 3. next/image 전환(현재 <img lazy>)=성능 최적화 후속. Vercel 배포=외부 설정.

# Design: web-write (Phase 3)

> Plan: `../../01-plan/features/web-write.plan.md` · Phase 0~2 재사용.
> upload(web Canvas) · 쓰기 서비스 포팅 · 낙관적 업데이트 · viewer 오버레이 · 모더레이션.
> 작성일: 2026-12-22

## 1. 전체 구조

```
로그인 사용자 → 서버액션(getUser 가드) → core 쓰기(client 주입) → Supabase(RLS 최종방어)
                                                            → Storage(magic-byte 검증)
클라 낙관적 업데이트 → 서버액션 → 성공 시 revalidate / 실패 시 롤백
```

## 2. 이미지 업로드 — 웹 Canvas (유일한 신규 설계)

> 앱 upload.ts 의 `pick`(네이티브 피커+manipulator)만 웹용으로 교체. `upload()`의 보안검증
> (**magic-byte sniff**·byteLength·실측 MIME·경로)은 재사용.
> ⚠️ Content-Length 선검사는 **웹엔 N/A**(검증 #2): 앱은 fetch(uri).arrayBuffer() 전 Content-Length 로
>   OOM 방어했으나, 웹은 Canvas blob(이미 메모리)이라 `blob.size`/`file.size` 가 권위값. 대신
>   createImageBitmap 전 file.size + 메가픽셀 가드로 OOM 방어(§2.2 CRITICAL).

### 2.1 core: uploadService (client 주입)
```ts
// packages/core/src/uploadService.ts
import type { SupabaseClient } from '@supabase/supabase-js'

const BUCKET = 'thumbnails'
const MAX_BYTES = 8 * 1024 * 1024
type AllowedMime = 'image/jpeg' | 'image/png' | 'image/webp'

// magic-byte sniff — 앱 upload.ts:55 verbatim(polyglot 위장 차단)
function sniffImageMime(buf: ArrayBuffer): AllowedMime | null {
  const b = new Uint8Array(buf.slice(0, 16))
  if (b.length < 12) return null
  if (b[0]===0xff && b[1]===0xd8 && b[2]===0xff) return 'image/jpeg'
  if (b[0]===0x89 && b[1]===0x50 && b[2]===0x4e && b[3]===0x47) return 'image/png'
  if (b[0]===0x52&&b[1]===0x49&&b[2]===0x46&&b[3]===0x46 && b[8]===0x57&&b[9]===0x45&&b[10]===0x42&&b[11]===0x50) return 'image/webp'
  return null
}
function extFor(m: AllowedMime) { return m==='image/png'?'png':m==='image/webp'?'webp':'jpg' }

// blob(Canvas 리사이즈 결과) → Storage 업로드. 앱 upload() 보안검증 계승.
export async function uploadThumbnail(db: SupabaseClient, blob: Blob): Promise<{ url: string; path: string }> {
  const { data: { user }, error: authErr } = await db.auth.getUser()
  if (authErr || !user) throw new Error('로그인이 필요해요')
  if (blob.size > MAX_BYTES) throw new Error(`${Math.round(MAX_BYTES/1048576)}MB 이하 이미지만 올릴 수 있어요`)
  const arrayBuffer = await blob.arrayBuffer()
  if (arrayBuffer.byteLength > MAX_BYTES) throw new Error('이미지가 너무 커요')
  const sniffed = sniffImageMime(arrayBuffer)   // ★ magic-byte 최종 방어
  if (!sniffed) throw new Error('지원하지 않는 이미지 형식이에요')
  const path = `${user.id}/${crypto.randomUUID()}.${extFor(sniffed)}`
  const { error } = await db.storage.from(BUCKET).upload(path, arrayBuffer, { contentType: sniffed, upsert: false })
  if (error) throw new Error('이미지 업로드에 실패했어요. 다시 시도해주세요') // Supabase 세부 숨김(앱 L2)
  const { data } = db.storage.from(BUCKET).getPublicUrl(path)
  return { url: data.publicUrl, path }
}

export async function removeByUrl(db: SupabaseClient, url: string | null): Promise<void> {
  if (!url) return
  const marker = `/storage/v1/object/public/${BUCKET}/`
  const i = url.indexOf(marker)
  if (i < 0) return
  const path = url.slice(i + marker.length)
  await db.storage.from(BUCKET).remove([path]) // 실패 비치명(고아정리) — 로깅만
}
```

### 2.2 클라 Canvas 리사이즈 (pick 대체)
```ts
// apps/web/lib/imageResize.ts  ('use client')
// 앱 ImageManipulator(1600px, JPEG 0.8) 대응 — Canvas 로 리사이즈/압축.
const MAX_FILE_BYTES = 8 * 1024 * 1024
const MAX_MEGAPIXELS = 40 // 디코드 메모리 상한(예: 20000×20000=400MP 차단 → OOM 방지)

export async function resizeToBlob(file: File, maxW = 1600): Promise<Blob> {
  // ⚠️ CRITICAL(검증 #1): createImageBitmap 은 원본을 메모리에 디코드하므로 그 '전에' 가드.
  //   디스크상 작아도 거대 해상도면 디코드 시 OOM(앱엔 없던 웹 신규 노출).
  if (file.size > MAX_FILE_BYTES) throw new Error('8MB 이하 이미지만 올릴 수 있어요')
  const bitmap = await createImageBitmap(file) // HEIC 외 대부분 디코드. HEIC 는 안내(§HEIC)
  try {
    if ((bitmap.width * bitmap.height) / 1_000_000 > MAX_MEGAPIXELS) {
      throw new Error('이미지 해상도가 너무 커요')
    }
    const scale = Math.min(1, maxW / bitmap.width)
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob>((res, rej) =>
      canvas.toBlob((b) => (b ? res(b) : rej(new Error('이미지 변환 실패'))), 'image/jpeg', 0.8))
  } finally {
    bitmap.close()
  }
}
```
> **CRITICAL(검증 #1) 반영**: `createImageBitmap(file)` 전에 `file.size` + 디코드 후 메가픽셀 상한 검사. 8MB 검사가 출력 blob 에만 걸리면 "너무 늦음"(디코드 중 OOM). uploadThumbnail 의 byteLength 는 Storage 직전 최종방어로 유지.
> **HEIC 주의**: 브라우저 `createImageBitmap`은 HEIC 디코드 미지원 → 아이폰 사진(HEIC) 직접 선택 시 실패. `<input accept="image/jpeg,image/png,image/webp">` 로 1차 제한 + 실패 시 "JPG/PNG 로 올려주세요" 안내. (앱은 네이티브가 HEIC→JPEG 변환했지만 웹은 불가 — 트레이드오프.)

### 2.3 등록 서버액션 (업로드는 클라, DB insert 는 서버)
```ts
// 업로드는 클라에서(blob→Storage, 큰 바이너리를 서버액션에 안 실음) → url/path 반환
// → 서버액션 createPostAction(input + thumbnailUrl) 로 DB insert. 실패 시 removeByUrl 로 정리.
```

## 3. 쓰기 서비스 포팅 (client 주입, RLS 최종방어)

> 앱 postService 쓰기 메서드를 client 주입형으로. **PostgREST 에러는 반드시 throw**(앱 #10 — reject 안 하고 {error} 반환하므로 throw 안 하면 롤백 안 됨).

```ts
// packages/core/src/postService.ts (추가)
export async function createPost(db, input): Promise<Post>        // insert author_id=auth.uid, status active
export async function updatePost(db, id, input): Promise<Post>    // 소유자, 썸네일 교체 시 구파일 정리
export async function deletePost(db, id): Promise<void>           // 삭제 전 thumbnail_url 확보→삭제→removeByUrl
export async function toggleLike(db, postId, liked): Promise<void>// liked면 delete, 아니면 insert, result.error throw
export async function toggleSave(db, postId, saved): Promise<void>
export async function addComment(db, postId, body): Promise<Comment>
export async function deleteComment(db, commentId): Promise<void>
export async function toggleCommentLike(db, commentId, liked): Promise<void>
export async function votedSet(db, postIds): Promise<Set<string>> // 내 좋아요(앱 fetchVotedIds)
export async function savedSet(db, postIds): Promise<Set<string>>

// packages/core/src/followService.ts
export async function toggleFollow(db, targetId, currentlyFollowing): Promise<boolean>
export async function isFollowing(db, targetId): Promise<boolean>

// packages/core/src/moderationService.ts
export async function reportPost(db, postId, reason): Promise<void>
export async function reportComment(db, commentId, reason): Promise<void>
export async function reportUser(db, targetUserId, reason): Promise<void>
export async function blockMaker(db, authorId): Promise<void>
export async function unblock(db, blockedId): Promise<void>
```

> 공통(검증 반영 — per-op 명시):
> - **모든 쓰기**(토글뿐 아니라 insert/update/delete 전부)는 `if (error) throw error`(#10). PostgREST 는 reject 안 하고 `{error}` 반환 → throw 안 하면 롤백 안 됨.
> - 모든 쓰기는 내부에서 getUser() 확인 후 user.id 사용. RLS(author_id=auth.uid 등)가 최종방어.
> - **dedup swallow(앱 계승)**: report*/blockMaker 는 23505(중복) 삼킴(이미 신고/차단을 에러로 안 띄움). toggleFollow insert 는 duplicate 삼킴(follow.ts:64).
> - **self 방지(코드+DB 이중)**: reportUser/blockMaker 는 `targetUserId === user.id` 면 throw(moderation.ts:44,72) — DB CHECK 뿐 아니라 코드에서도.
> - **updatePost 썸네일 교체**: prevThumb 확보 → `prevThumb !== nextThumb` 일 때만 removeByUrl(변경 안 된 이미지 삭제 금지, 앱 #C16).
> - **createPost 실패 보정**: 업로드 성공 후 DB insert 실패 시 removeByUrl(path)로 고아 정리(앱 #20).

### 서버액션 가드 스켈레톤 (검증 — 심층방어 명시, Phase 2 HIGH-2 패턴)
```ts
// apps/web/app/(write)/actions.ts  'use server'
export async function toggleLikeAction(postId: string, liked: boolean): Promise<ActionResult> {
  try {
    const db = await createClient()
    const { data: { user } } = await db.auth.getUser() // ★ 래퍼도 독립 가드(RLS 와 이중)
    if (!user) return { ok: false, error: '로그인이 필요해요.' }
    await toggleLike(db, postId, liked)
    return { ok: true }
  } catch (e) { return { ok: false, error: e instanceof Error ? e.message : '처리에 실패했어요.' } }
}
// 모든 쓰기 액션 동일 패턴(getUser 가드 + core + RLS 최종방어).
```

### 입력 검증 — LIMITS 이중(폼 + 서버액션) (검증 반영)
```ts
// packages/core 또는 apps/web 공유: 앱 validation.ts LIMITS 포팅
export const LIMITS = { title: 120, description: 2000, comment: 1000, reason: 500,
  nickname: 20, bio: 160, tag: 24, tagCount: 6 } as const
// 폼: maxLength 로 1차. 서버액션: 길이 재검증(never trust client, 시스템 경계 검증).
//   title 1~120, description ≤2000, comment 1~1000, reason 1~500 초과/미달 거부.
```

## 4. 낙관적 업데이트 (react-query 없이)

> Phase 1 은 서버액션 기반. 쓰기 상호작용은 **로컬 낙관 상태 + 서버액션 + 실패 롤백**.

```tsx
// 예: 좋아요 버튼(Client Component) — 더블클릭 가드 포함(검증 MEDIUM)
const [liked, setLiked] = useState(initialLiked)
const [votes, setVotes] = useState(initialVotes)
const [pending, setPending] = useState(false)
async function toggle() {
  if (pending) return // ★ 인플라이트 중 재진입 차단(더블클릭 → 23505/순서 레이스 방지)
  const prev = { liked, votes }
  setPending(true)
  setLiked(!liked); setVotes(votes + (liked ? -1 : 1)) // 낙관
  try {
    const res = await toggleLikeAction(postId, prev.liked)
    if (!res.ok) { setLiked(prev.liked); setVotes(prev.votes) } // 롤백 + 에러 토스트
  } finally { setPending(false) }
}
// 버튼 disabled={pending} 로도 2차 방어.
```
- **신규 작품 등록 즉시 반영**: `/submit` 성공 → `router.push('/u/{me}')` 또는 피드. revalidate 로 서버 재조회. 낙관삽입은 피드 복제지연 이슈([[rn-android-navbar-optimistic-insert]]) 있으므로 등록은 redirect+revalidate 가 안전.
- **비로그인 가드**: 좋아요·댓글 등 버튼은 useAuth() 로 로그인 확인 → 미로그인 시 /login 유도.

## 5. viewer 오버레이 (로그인 시 상태표시, FR-08)

> Phase 1 읽기 함수는 viewer 없음. 로그인 사용자용으로 voted/saved/following 을 **별도 1회 조회**로 오버레이(앱 fetchVotedIds 패턴 — embed 안 함).

```ts
// 상세/피드에서: 로그인 시 votedSet/savedSet 조회 → 카드에 liked/saved 주입
// 프로필에서: isFollowing 조회 → 팔로우 버튼 상태
// 서버 컴포넌트에서 user 있으면 조회, 없으면 생략(비로그인 공개 읽기 그대로)
```

## 6. 쓰기 UI 배치
| 기능 | 위치 | 컴포넌트 |
|------|------|----------|
| 작품 등록/수정 | `/submit` (+ NavBar "작품 올리기") | SubmitForm(클라) |
| 좋아요/저장 | 상세·카드 | LikeButton·SaveButton(클라) |
| 댓글 쓰기/삭제/좋아요 | 상세 | CommentComposer·CommentActions |
| 팔로우 | 프로필 | FollowButton |
| 신고/차단 | 상세·프로필·댓글 메뉴 | ActionMenu(신고/차단) |

- 서버액션: `(write)/actions.ts` — 각 쓰기를 getUser 가드 + core 호출로 래핑.

## 7. 보안 (security-reviewer 대상)
- [ ] 업로드: **createImageBitmap 전 file.size+메가픽셀 가드(OOM)** + magic-byte sniff(polyglot)·byteLength·실측 MIME·경로 flat(NFR-01)
- [ ] 쓰기 서버액션: getUser 가드(래퍼 독립) + RLS 최종방어 이중(NFR-02)
- [ ] PostgREST 에러 throw — **모든 쓰기**(토글+insert/update/delete), dedup(23505)만 선별 삼킴(NFR-04)
- [ ] 입력 검증 **이중**(폼 maxLength + 서버액션 재검증): title 1~120·desc ≤2000·comment 1~1000·reason 1~500·tag ≤24/6개
- [ ] self-report/block 방지(코드 throw + DB CHECK 이중)
- [ ] 삭제: Storage 고아파일 정리(removeByUrl), updatePost 는 prevThumb≠nextThumb 일 때만

## 8. 구현 순서 (Do 체크리스트)
1. [ ] core: uploadService(web) + postService 쓰기 + followService + moderationService + votedSet/savedSet
2. [ ] `(write)/actions.ts` 서버액션(getUser 가드)
3. [ ] `lib/imageResize.ts`(Canvas) + `/submit` SubmitForm(등록/수정)
4. [ ] LikeButton·SaveButton·CommentComposer(상세 통합) + 낙관적 업데이트
5. [ ] FollowButton(프로필) + viewer 오버레이(voted/saved/following)
6. [ ] ActionMenu(신고/차단) + NavBar "작품 올리기"(로그인 시)
7. [ ] tsc+build + code-reviewer + security-reviewer + 라이브 스모크
   - 로그인→작품등록(이미지)→피드반영, 좋아요·댓글·팔로우, 신고·차단, 비이미지 거부

**병렬**: 1(core) 선행 → 3(등록) ∥ 4(상호작용) ∥ 5(팔로우) ∥ 6(모더레이션).

## 9. 검증 반영 (design-validator, 82→go)
- ✅ CRITICAL #1: resizeToBlob 에 createImageBitmap 전 file.size+메가픽셀 가드(OOM 방어, 앱엔 없던 웹 신규 노출).
- ✅ CRITICAL #2: Content-Length "재사용" 오기 정정 → 웹 N/A(byteLength 권위), §2.2 가드로 대체.
- ✅ MEDIUM: 에러 throw per-op 명시, dedup(23505)·follow duplicate 삼킴, self-report/block 코드 throw, updatePost prevThumb≠nextThumb, createPost 실패 보정 removeByUrl.
- ✅ MEDIUM: 서버액션 getUser 가드 스켈레톤 추가(심층방어, Phase2 HIGH-2 패턴).
- ✅ MEDIUM: LIMITS 전체 포팅 + 폼·서버액션 이중 검증.
- ✅ MEDIUM: 낙관적 토글 더블클릭 pending 가드.
- ✅ 확인: magic-byte verbatim, deletePost 정리 순서, fetchVotedIds 패턴 충실.

## 10. 다음
`/pdca do web-write` — 순서대로 구현. 가장 위험한 업로드부터 라이브 검증.

---

## 11. 구현 완료 기록 (2026-12-22)

**Phase 3 Do 완료 — 코드리뷰·보안리뷰·라이브 검증.**

| DoD | 검증 |
|-----|------|
| 작품등록(FR-01) | ✅ /submit 폼(Canvas 리사이즈→업로드→createPost), 비로그인 307→/login |
| 이미지업로드(FR-02) | ✅ magic-byte sniff·OOM 가드(file.size+25MP)·Storage. IDOR 검증 추가 |
| 수정/삭제(FR-03) | ✅ core updatePost/deletePost(prevThumb≠next 정리, ISR 무효화) — UI 버튼 Phase3 잔여 |
| 좋아요/저장(FR-04) | ✅ PostActions 낙관적+catch롤백+더블클릭가드. 라이브 like insert 201 |
| 댓글(FR-05) | ✅ CommentComposer 작성. 라이브 comment insert 201. 삭제/좋아요 버튼 잔여 |
| 팔로우(FR-06) | ✅ FollowButton 낙관적+본인숨김 |
| 신고/차단(FR-07) | ✅ core moderationService. ActionMenu UI 잔여 |
| viewer상태(FR-08) | ✅ votedSet/savedSet/isFollowing 오버레이(로그인 시) |

**코드리뷰 HIGH 4 수정**: ①deletePost ISR 무효화 ②create/updatePost 서버측 normalizeUrl ③낙관적 토글 catch 롤백(PostActions/FollowButton) ④OOM 상한 40→25MP + follow dedup error.code.
**보안리뷰(IDOR) 수정**: isOwnedThumbnailUrl 신규(bucket prefix+ownerId+uuid.ext 패턴, 단위 6/6). createPost/updatePost 임의 img 차단, removeByUrl 본인소유만. Storage RLS(foldername[1]=auth.uid)가 최종방어.

**잔여(Phase3 후속 or Phase4)**: 작품 수정/삭제 버튼, 댓글 삭제/좋아요 버튼, 신고/차단 ActionMenu UI(core·actions 다 됨, UI만). BlockedList=Phase4.
**Google OAuth**: Google Cloud `vibelab-web` 웹 클라이언트 존재(628809869373-liln...). "missing OAuth secret" 에러=Supabase 대시보드 Google provider에 Client ID/Secret 미입력. 사용자 설정 대기(리디렉션 URI=supabase.co/auth/v1/callback). 로그인폼에 OAuth 실패 안내 추가.

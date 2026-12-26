/**
 * @vibelab/core — Post 읽기 서비스 (client 주입형).
 *
 * ★ client 주입: 앱의 전역 supabase 싱글톤 대신 SupabaseClient 를 인자로 받는다.
 *   SSR 은 요청마다 다른 쿠키 세션이 필요하므로 싱글톤 불가 — server/browser 클라이언트
 *   어느 쪽이든 주입 가능. (설계 web-foundation.design.md §4)
 *
 * Phase 0 범위: 공개 anon 읽기만(listPage, getById). 내 좋아요 여부(fetchVotedIds)는
 *   인증 세션 필요 → Phase 3.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { POST_SELECT, COMMENT_SELECT } from './select';
import { toPost, toComment } from './mappers';
import { normalizeTags, normalizeUrl, LIMITS, isUuid } from './validation';
import { removeByUrl, isOwnedThumbnailUrl } from './uploadService';
import type { RawPost, Post, RawComment, Comment } from './types';

/** 작품 등록/수정 입력(웹 폼 → core) */
export interface PostInput {
  type: 'web' | 'app';
  title: string;
  tagline: string;
  link: string; // 웹/데모 링크. web 타입 필수, app 타입은 선택(홈페이지 등)
  iosLink?: string; // app 타입의 App Store 링크(선택)
  androidLink?: string; // app 타입의 Play Store 링크(선택)
  tags: string[];
  img: string | null; // 업로드된 thumbnail url
}

export const PAGE_SIZE = 24; // 앱 postService.PAGE_SIZE 계승

export interface PostPage {
  items: Post[];
  nextCursor: string | null;
}

/**
 * 커서(keyset) 페이지네이션. 복합 커서 (created_at, id) — created_at 만 쓰면 동일 시각
 * 행이 경계에서 누락됨(앱 버그 #13 회귀 방지). 커서 포맷 "<created_at>|<id>".
 * nextCursor === null 이면 마지막 페이지.
 */
export async function listPage(
  db: SupabaseClient,
  cursor: string | null = null,
): Promise<PostPage> {
  let q = db
    .from('posts')
    .select(POST_SELECT)
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .order('id', { ascending: false }) // 안정 정렬 tiebreaker
    .limit(PAGE_SIZE);

  if (cursor) {
    // 커서는 서버 생성값만 허용 — 클라가 임의 문자열을 보내 .or() 논리식을 조작하지 못하게
    // 포맷 검증(ISO timestamp | UUID). 미스매치는 거부(anon 공개 읽기라 영향은 작지만 불변식 강제).
    const m = cursor.match(/^([\d]{4}-[\d]{2}-[\d]{2}T[\d:.+\-Z]+)\|([0-9a-f-]{36})$/i);
    if (m) {
      const [, cTime, cId] = m;
      q = q.or(`created_at.lt.${cTime},and(created_at.eq.${cTime},id.lt.${cId})`);
    } else if (/^[\d]{4}-[\d]{2}-[\d]{2}T[\d:.+\-Z]+$/.test(cursor)) {
      q = q.lt('created_at', cursor); // 구 포맷 호환(id 없는 커서, timestamp 만)
    } else {
      throw new Error('invalid cursor');
    }
  }

  const { data, error } = await q;
  if (error) throw error;

  const rows = (data ?? []) as unknown as RawPost[];
  const items = rows.map(toPost);
  const last = rows[rows.length - 1];
  const nextCursor =
    rows.length === PAGE_SIZE && last ? `${last.created_at}|${last.id}` : null;

  return { items, nextCursor };
}

// ─── 쓰기 (인증 필요, RLS 최종방어, PostgREST 에러 반드시 throw #10) ───

function assertLen(val: string, min: number, max: number, label: string): void {
  const n = val.trim().length;
  if (n < min || n > max) throw new Error(`${label}은 ${min}~${max}자로 입력해주세요.`);
}

/** 작품 입력 공통 검증(create·update 동일 적용, M-03). enum·필수·길이·URL 서버 경계 검증. */
function assertPostInput(input: PostInput): void {
  if (input.type !== 'web' && input.type !== 'app') throw new Error('작품 유형이 올바르지 않아요.');
  assertLen(input.title, 1, LIMITS.title, '제목');
  if (input.tagline.trim().length > LIMITS.description) throw new Error('설명이 너무 길어요.');
}

/**
 * 작품 링크 검증·정규화(create/update 공통). post_type 연동 정책:
 *  - web: link_url(웹/데모) 필수. ios/android 는 무시(null).
 *  - app: ios/android 중 최소 1개 필수. link_url(홈페이지)·나머지 하나는 선택.
 * 반환값은 DB insert/update 에 바로 쓸 컬럼 3개. 폼 우회 직접 POST 도 이 서버 검증으로 차단.
 */
function resolveLinks(input: PostInput): {
  link_url: string;
  ios_link: string | null;
  android_link: string | null;
} {
  const web = input.link?.trim() ? normalizeUrl(input.link) : null;
  const ios = input.iosLink?.trim() ? normalizeUrl(input.iosLink) : null;
  const android = input.androidLink?.trim() ? normalizeUrl(input.androidLink) : null;

  // 입력된 링크가 http(s) 로 정규화 안 되면(잘못된 주소) 거부.
  if (input.link?.trim() && !web) throw new Error('웹 링크는 올바른 http/https 주소여야 해요.');
  if (input.iosLink?.trim() && !ios) throw new Error('App Store 링크는 올바른 http/https 주소여야 해요.');
  if (input.androidLink?.trim() && !android)
    throw new Error('Play 스토어 링크는 올바른 http/https 주소여야 해요.');

  if (input.type === 'app') {
    // app 작품: 스토어 어디로도 못 보내는 작품 방지 → ios/android 중 최소 1개 필수.
    if (!ios && !android) throw new Error('앱 작품은 App Store 또는 Play 스토어 링크 중 하나 이상이 필요해요.');
    // link_url 은 NOT NULL 이라 홈페이지 없으면 대표 스토어 링크로 채움(ios 우선).
    return { link_url: web ?? ios ?? android!, ios_link: ios, android_link: android };
  }

  // web 작품: 웹 링크 필수, 스토어 링크는 미사용(null).
  if (!web) throw new Error('작품 링크는 올바른 http/https 주소여야 해요.');
  return { link_url: web, ios_link: null, android_link: null };
}

/** 작품 등록. author_id=auth.uid, status active. 실패 시 호출부가 썸네일 정리. */
export async function createPost(db: SupabaseClient, input: PostInput): Promise<Post> {
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) throw new Error('로그인이 필요해요.');
  assertPostInput(input);
  // 서버측 URL 검증 + post_type별 링크 정책(web=웹 필수, app=스토어 최소1개) — 폼 우회 직접 POST 방어.
  const links = resolveLinks(input);
  // 썸네일은 '본인 소유' 썸네일 URL 만 허용(IDOR/임의 URL 저장 방어). 없으면 null.
  const safeThumb = isOwnedThumbnailUrl(db, input.img, user.id) ? input.img : null;
  if (input.img && !safeThumb) throw new Error('올바르지 않은 썸네일이에요.');
  const { data, error } = await db
    .from('posts')
    .insert({
      author_id: user.id,
      post_type: input.type,
      title: input.title,
      description: input.tagline,
      link_url: links.link_url,
      ios_link: links.ios_link,
      android_link: links.android_link,
      tags: normalizeTags(input.tags),
      thumbnail_url: safeThumb,
    })
    .select(POST_SELECT)
    .single();
  if (error) throw error;
  return toPost(data as unknown as RawPost);
}

/** 작품 수정(소유자, RLS 강제). 썸네일 교체 시 구파일 정리(prev≠next 일 때만, #C16). */
export async function updatePost(
  db: SupabaseClient,
  postId: string,
  input: PostInput,
): Promise<Post> {
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) throw new Error('로그인이 필요해요.');

  const { data: before } = await db
    .from('posts')
    .select('thumbnail_url')
    .eq('id', postId)
    .maybeSingle();
  const prevThumb = (before as { thumbnail_url: string | null } | null)?.thumbnail_url ?? null;
  // 썸네일 결정:
  //  - 변경 없음(input.img === prevThumb): 기존 DB 값 그대로(이미 신뢰됨, 재검증 안 함).
  //    앱/시드가 만든 기존 썸네일이 소유패턴과 달라도 거부되지 않게 — "올바르지 않은 썸네일" 오탐 수정.
  //  - 새로 설정(input.img !== prevThumb): 본인 소유 썸네일만 허용(IDOR 방어).
  let nextThumb: string | null;
  if (input.img === prevThumb) {
    nextThumb = prevThumb; // 변경 없음 → 유지
  } else if (!input.img) {
    nextThumb = null; // 썸네일 제거
  } else {
    if (!isOwnedThumbnailUrl(db, input.img, user.id)) {
      throw new Error('올바르지 않은 썸네일이에요.');
    }
    nextThumb = input.img;
  }

  assertPostInput(input); // 수정도 생성과 동일 검증(M-03: 설명 길이·enum 누락 수정)
  const links = resolveLinks(input); // post_type별 링크 정책(create 와 동일)
  const { data, error } = await db
    .from('posts')
    .update({
      post_type: input.type,
      title: input.title,
      description: input.tagline,
      link_url: links.link_url,
      ios_link: links.ios_link,
      android_link: links.android_link,
      tags: normalizeTags(input.tags),
      thumbnail_url: nextThumb,
    })
    .eq('id', postId)
    .eq('author_id', user.id) // 심층방어: 본인 작품만 수정(RLS 외 서버 레벨 소유권 가드)
    .select(POST_SELECT)
    .single();
  if (error) throw error;
  if (prevThumb && prevThumb !== nextThumb) await removeByUrl(db, prevThumb); // 변경된 경우만
  return toPost(data as unknown as RawPost);
}

/**
 * 작품 삭제 — ownerId(본인) 조건으로 서버 레벨 소유권 가드(RLS 외 심층방어).
 * 썸네일 정리를 위해 본인 소유 행만 먼저 조회하고, 그 행이 있을 때만 삭제한다.
 * (DELETE 는 RLS 로 0행 삭제돼도 error 가 없어 '성공'으로 응답하는 함정 → 조회로 소유 확인.)
 */
export async function deletePost(db: SupabaseClient, postId: string, ownerId: string): Promise<void> {
  const { data: row } = await db
    .from('posts')
    .select('thumbnail_url')
    .eq('id', postId)
    .eq('author_id', ownerId)
    .maybeSingle();
  if (!row) throw new Error('삭제 권한이 없거나 이미 삭제된 작품이에요.');
  const { error } = await db.from('posts').delete().eq('id', postId).eq('author_id', ownerId);
  if (error) throw error;
  await removeByUrl(db, (row as { thumbnail_url: string | null } | null)?.thumbnail_url ?? null);
}

/** 좋아요 토글. liked=true면 삭제. result.error 반드시 throw(#10). */
export async function toggleLike(
  db: SupabaseClient,
  postId: string,
  liked: boolean,
): Promise<void> {
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) throw new Error('로그인이 필요해요.');
  const result = liked
    ? await db.from('likes').delete().match({ post_id: postId, user_id: user.id })
    : await db.from('likes').insert({ post_id: postId, user_id: user.id });
  if (result.error) throw result.error;
}

/** 저장(북마크) 토글. saved=true면 삭제. */
export async function toggleSave(
  db: SupabaseClient,
  postId: string,
  saved: boolean,
): Promise<void> {
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) throw new Error('로그인이 필요해요.');
  const result = saved
    ? await db.from('saves').delete().match({ post_id: postId, user_id: user.id })
    : await db.from('saves').insert({ post_id: postId, user_id: user.id });
  if (result.error) throw result.error;
}

/** 댓글 작성 — 서버가 생성한 실제 Comment 반환(#9). body 1~1000. */
export async function addComment(
  db: SupabaseClient,
  postId: string,
  body: string,
): Promise<Comment> {
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) throw new Error('로그인이 필요해요.');
  assertLen(body, 1, LIMITS.comment, '댓글');
  const { data, error } = await db
    .from('comments')
    .insert({ post_id: postId, user_id: user.id, body })
    .select(COMMENT_SELECT)
    .single();
  if (error) throw error;
  return toComment(data as unknown as RawComment);
}

/** 댓글 삭제 — ownerId(본인) 조건으로 서버 레벨 소유권 가드(RLS 외 심층방어). */
export async function deleteComment(db: SupabaseClient, commentId: string, ownerId: string): Promise<void> {
  const { error } = await db.from('comments').delete().eq('id', commentId).eq('user_id', ownerId);
  if (error) throw error;
}

/** 댓글 좋아요 토글. liked=true면 삭제. */
export async function toggleCommentLike(
  db: SupabaseClient,
  commentId: string,
  liked: boolean,
): Promise<void> {
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) throw new Error('로그인이 필요해요.');
  const result = liked
    ? await db.from('comment_likes').delete().match({ comment_id: commentId, user_id: user.id })
    : await db.from('comment_likes').insert({ comment_id: commentId, user_id: user.id });
  if (result.error) throw result.error;
}

/**
 * 내가 좋아요한 postId 집합(viewer 오버레이, 앱 fetchVotedIds). 배치 1회 조회.
 * userId 가 주어지면 getUser() 원격 왕복을 생략(호출부가 이미 세션을 알 때 — 성능).
 */
export async function votedSet(
  db: SupabaseClient,
  postIds: string[],
  userId?: string,
): Promise<Set<string>> {
  if (postIds.length === 0) return new Set();
  const uid = userId ?? (await db.auth.getUser()).data.user?.id;
  if (!uid) return new Set();
  const { data, error } = await db
    .from('likes')
    .select('post_id')
    .eq('user_id', uid)
    .in('post_id', postIds);
  if (error) throw error;
  return new Set((data ?? []).map((r: { post_id: string }) => r.post_id));
}

/** 내가 저장한 작품 목록(최신 저장순). 앱 listSaved 계승(saves→posts inner 조인). */
export async function listSaved(db: SupabaseClient): Promise<Post[]> {
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return [];
  const { data, error } = await db
    .from('saves')
    .select(
      `created_at, post:posts!inner ( id, author_id, post_type, title, description, link_url,
        thumbnail_url, tags, like_count, comment_count, created_at, status,
        author:profiles!posts_author_id_fkey ( nickname, avatar_url ) )`,
    )
    .eq('user_id', user.id)
    .eq('post.status', 'active')
    .order('created_at', { ascending: false })
    .limit(LIST_CAP);
  if (error) throw error;
  const rows = (data ?? []) as unknown as { post: RawPost | null }[];
  return rows.map((r) => r.post).filter((p): p is RawPost => !!p).map(toPost);
}

/** 팔로잉 피드 — 내가 팔로우한 작성자들의 작품(최신순). 앱 listFollowing 계승. */
export async function listFollowing(db: SupabaseClient): Promise<Post[]> {
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return [];
  const { data: follows, error: fErr } = await db
    .from('follows')
    .select('following_id')
    .eq('follower_id', user.id)
    .limit(500); // .in() URL 길이 안전 상한(팔로잉 500 초과는 드묾, 414 방지)
  if (fErr) throw fErr;
  const ids = (follows ?? []).map((f: { following_id: string }) => f.following_id);
  if (ids.length === 0) return [];
  const { data, error } = await db
    .from('posts')
    .select(POST_SELECT)
    .in('author_id', ids)
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .limit(LIST_CAP);
  if (error) throw error;
  return ((data ?? []) as unknown as RawPost[]).map(toPost);
}

/**
 * 내가 좋아요한 commentId 집합(viewer 오버레이, 앱 fetchLikedCommentIds). 배치 1회.
 * userId 가 주어지면 getUser() 원격 왕복을 생략(호출부가 이미 세션을 알 때 — 성능).
 */
export async function likedCommentSet(
  db: SupabaseClient,
  commentIds: string[],
  userId?: string,
): Promise<Set<string>> {
  if (commentIds.length === 0) return new Set();
  const uid = userId ?? (await db.auth.getUser()).data.user?.id;
  if (!uid) return new Set();
  const { data, error } = await db
    .from('comment_likes')
    .select('comment_id')
    .eq('user_id', uid)
    .in('comment_id', commentIds);
  if (error) throw error;
  return new Set((data ?? []).map((r: { comment_id: string }) => r.comment_id));
}

/**
 * 내가 저장한 postId 집합(viewer 오버레이). 배치 1회 조회.
 * userId 가 주어지면 getUser() 원격 왕복을 생략(호출부가 이미 세션을 알 때 — 성능).
 */
export async function savedSet(
  db: SupabaseClient,
  postIds: string[],
  userId?: string,
): Promise<Set<string>> {
  if (postIds.length === 0) return new Set();
  const uid = userId ?? (await db.auth.getUser()).data.user?.id;
  if (!uid) return new Set();
  const { data, error } = await db
    .from('saves')
    .select('post_id')
    .eq('user_id', uid)
    .in('post_id', postIds);
  if (error) throw error;
  return new Set((data ?? []).map((r: { post_id: string }) => r.post_id));
}

/** 단일 작품 조회 (공개 anon, status=active). 없으면 null. */
export async function getById(db: SupabaseClient, id: string): Promise<Post | null> {
  if (!isUuid(id)) return null; // 비 UUID → DB 오류 대신 null(호출부 notFound, M-11)
  const { data, error } = await db
    .from('posts')
    .select(POST_SELECT)
    .eq('id', id)
    .eq('status', 'active')
    .maybeSingle();
  if (error) throw error;
  return data ? toPost(data as unknown as RawPost) : null;
}

/** 단일 조회 목록(작성자 작품 등)의 명시적 상한 — 조용한 truncation 방지(앱 LIST_CAP=200). */
export const LIST_CAP = 200;

/**
 * 랭킹 목록(daily/weekly/all). rankings→posts FK 조인 + active 필터(앱 postService.ts:177 계승).
 * 배치 이후 hidden/removed 로 바뀐 작품은 제외(일반 화면은 status 명시 필요).
 */
export async function rankings(
  db: SupabaseClient,
  period: 'daily' | 'weekly' | 'monthly' | 'all',
): Promise<Post[]> {
  const { data, error } = await db
    .from('rankings')
    .select(`rank, post:posts!rankings_post_id_fkey ( ${POST_SELECT} )`)
    .eq('period', period)
    .order('rank', { ascending: true })
    .limit(100);
  if (error) throw error;
  const ranked = (data ?? []) as unknown as { rank: number; post: RawPost | null }[];
  // rank 순서 유지하며 join 된 active post 만 추출(삭제=null, 숨김=non-active 제외).
  return ranked
    .map((r) => r.post)
    .filter((p): p is RawPost => !!p && p.status === 'active')
    .map(toPost);
}

/** 랭킹 배지 — 작품이 daily/weekly Top N 에 들면 부여하는 라벨(발견·고도화 P1-2). */
export type RankBadge = { period: 'daily' | 'weekly'; rank: number; label: string };

/** 배지 부여 상한: Top N 까지만 "자랑할 만한" 순위로 인정. */
export const BADGE_TOP_N = 10;

function badgeLabel(period: 'daily' | 'weekly', rank: number): string {
  const when = period === 'daily' ? '오늘' : '이번 주';
  return rank === 1 ? `${when} 1위` : `${when} ${rank}위`;
}

/**
 * 여러 작품의 랭킹 배지를 한 번에 조회(N+1 방지). post_id → RankBadge 맵.
 * daily·weekly 중 "더 자랑스러운" 것 우선: daily > weekly, 같은 period면 낮은 rank.
 * Top N 밖이거나 랭킹 없으면 맵에 없음(= 배지 없음, 정직).
 */
export async function rankBadges(
  db: SupabaseClient,
  postIds: string[],
): Promise<Record<string, RankBadge>> {
  if (postIds.length === 0) return {};
  const { data, error } = await db
    .from('rankings')
    .select('post_id, period, rank')
    .in('post_id', postIds)
    .in('period', ['daily', 'weekly'])
    .lte('rank', BADGE_TOP_N);
  if (error) throw error;
  const rows = (data ?? []) as { post_id: string; period: 'daily' | 'weekly'; rank: number }[];

  const out: Record<string, RankBadge> = {};
  // 우선순위 점수: 낮을수록 좋음. 더 높은 성취(낮은 rank) 우선, 동순위면 daily(더 신선) 우선.
  // 예: weekly 1위(1.0) < daily 8위(8.?) → "이번 주 1위"가 더 자랑스러운 트로피.
  const priority = (r: { period: 'daily' | 'weekly'; rank: number }) =>
    r.rank * 10 + (r.period === 'daily' ? 0 : 1);
  for (const r of rows) {
    const cur = out[r.post_id];
    if (!cur || priority(r) < priority(cur)) {
      out[r.post_id] = { period: r.period, rank: r.rank, label: badgeLabel(r.period, r.rank) };
    }
  }
  return out;
}

/** 특정 작성자의 작품 목록(최신순, LIST_CAP 상한). 앱 postService.ts:207 계승. */
export async function listByAuthor(db: SupabaseClient, authorId: string): Promise<Post[]> {
  const { data, error } = await db
    .from('posts')
    .select(POST_SELECT)
    .eq('author_id', authorId)
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .limit(LIST_CAP);
  if (error) throw error;
  return ((data ?? []) as unknown as RawPost[]).map(toPost);
}

/**
 * 제목·설명·태그 검색. 앱 postService.ts:228 의 PostgREST .or() 인젝션 가드 verbatim.
 * ⚠️ 패러프레이즈 금지 — 쉼표·괄호가 .or() 논리 문법으로 해석됨(#14), 태그는 cs 정확매칭(#34).
 */
export async function search(db: SupabaseClient, term: string): Promise<Post[]> {
  const t = term.trim();
  if (!t) return [];
  // LIKE 메타문자 제거 후 값 전체를 따옴표로 감싸고 "·\ 를 escape.
  const like = `%${t.replace(/[%_]/g, '')}%`;
  const quoted = '"' + like.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
  // tags 는 text[] → cs(배열 포함)로 정확 매칭. 저장(normalizeTags: trim→lowercase→slice)과 규칙 일치해야
  // "next.js"·"react-native" 같은 점·하이픈 태그를 찾을 수 있음(L-05). 단 PostgREST 배열 리터럴 주입
  // 문자( , { } " \ )만 제거하고 점·하이픈·유니코드는 보존. 공백은 태그 경계라 함께 제거.
  const tagVal = t.toLowerCase().replace(/[,{}"\\\s]/g, '').slice(0, LIMITS.tag);
  const tagClause = tagVal ? `,tags.cs.{${tagVal}}` : '';
  const { data, error } = await db
    .from('posts')
    .select(POST_SELECT)
    .eq('status', 'active')
    .or(`title.ilike.${quoted},description.ilike.${quoted}${tagClause}`)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw error;
  return ((data ?? []) as unknown as RawPost[]).map(toPost);
}

/**
 * @vibelab/core — PostgREST SELECT 상수 (조인 우회 SSOT).
 *
 * ⚠️ anon 키는 profiles 직접 SELECT 가 RLS 로 막힘(42501). 작성자 정보는 반드시
 * posts → profiles FK 조인으로만 공개 필드(nickname, avatar_url)를 끌어온다.
 * 앱 preview/src/lib/postService.ts:84 그대로 — 변경 시 양쪽 동시 반영.
 */
export const POST_SELECT = `
  id, author_id, post_type, title, description, link_url, ios_link, android_link, thumbnail_url, tags,
  like_count, comment_count, created_at, status,
  author:profiles!posts_author_id_fkey ( nickname, avatar_url )
` as const;

/** 댓글 조인 — user:profiles FK 로 작성자 공개 필드만 */
export const COMMENT_SELECT = `
  id, body, created_at, user_id, like_count,
  user:profiles!comments_user_id_fkey ( nickname, avatar_url )
` as const;

/**
 * 프로필 전용 조인 — author 에 bio 포함(POST_SELECT 는 bio 미포함).
 * bio 는 RLS 로 막힌 게 아니라 조인 SELECT 에 넣어야 나온다(기존 generate-profile-pages.mjs 와 동일).
 */
export const PROFILE_POST_SELECT = `
  id, author_id, post_type, title, description, link_url, ios_link, android_link, thumbnail_url, tags,
  like_count, comment_count, created_at, status,
  author:profiles!posts_author_id_fkey ( nickname, avatar_url, bio )
` as const;

/**
 * @vibelab/core — Supabase raw(snake) → 앱 DTO(camel) 매핑.
 *
 * ★ 시각 비의존(time-free): ago/score 같은 Date.now() 파생값은 여기서 계산하지 않는다.
 *   SSR(서버 시각)에서 계산하면 클라이언트 hydration 과 불일치(mismatch) 발생.
 *   상대시각·랭킹점수는 클라이언트 훅(usePostDisplay, Phase 1)에서 createdAt 으로 파생.
 */
import { normalizeTags } from './validation';
import { safeUrl } from './seo';
import type { RawPost, Post, RawComment, Comment } from './types';

// UGC 이미지 URL 은 매핑 단계에서 http(s) 스킴만 통과(data:/javascript:/추적픽셀 차단).
// 모든 소비처(<img src>, OG, JSON-LD)가 자동으로 안전 — 방어를 한 곳에 모음.
function safeImg(raw: string | null | undefined): string | null {
  return raw ? safeUrl(raw) : null;
}

export function toPost(raw: RawPost): Post {
  return {
    id: raw.id,
    type: raw.post_type,
    title: raw.title,
    tagline: raw.description ?? '',
    maker: raw.author?.nickname ?? '(알 수 없음)',
    makerImg: safeImg(raw.author?.avatar_url) ?? '', // 없으면 이니셜 폴백(외부 요청 금지)
    img: safeImg(raw.thumbnail_url), // 없으면 null → 브랜드 플레이스홀더(가짜 사진 금지)
    votes: raw.like_count,
    comments: raw.comment_count,
    tags: normalizeTags(raw.tags), // NULL/비문자 방어
    link: raw.link_url,
    iosLink: raw.ios_link ?? null,
    androidLink: raw.android_link ?? null,
    authorId: raw.author_id,
    createdAt: raw.created_at, // 정렬·상대시각 파생의 원본
  };
}

export function toComment(raw: RawComment): Comment {
  return {
    id: raw.id,
    user: raw.user?.nickname ?? '?',
    userImg: safeImg(raw.user?.avatar_url) ?? '',
    body: raw.body,
    likes: raw.like_count ?? 0,
    authorId: raw.user_id,
    createdAt: raw.created_at,
  };
}

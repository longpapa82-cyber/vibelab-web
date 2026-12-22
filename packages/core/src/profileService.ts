/**
 * @vibelab/core — 메이커 프로필 읽기 (client 주입형, anon 조인 우회).
 *
 * ⚠️ anon 은 profiles 직접 SELECT 가 RLS 로 막힘(42501). 프로필 기본정보는 posts→profiles
 *    조인의 author 에서 추출. 작품 0개 메이커는 조인에 안 잡힘 → 공개 페이지 없음(기존
 *    generate-profile-pages.mjs 와 동일 정책). bio 는 PROFILE_POST_SELECT 로 조인 확보.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { PROFILE_POST_SELECT } from './select';
import { toPost } from './mappers';
import { safeUrl } from './seo';
import { LIST_CAP } from './postService';
import { isOwnedThumbnailUrl } from './uploadService';
import { LIMITS, isUuid } from './validation';
import type { RawPost, Post } from './types';

export interface PublicProfile {
  id: string;
  nickname: string;
  avatarUrl: string | null;
  bio: string | null;
  posts: Post[];
}

type RawProfilePost = RawPost & {
  author: { nickname: string; avatar_url: string | null; bio: string | null } | null;
};

export interface ProfileFull extends PublicProfile {
  followerCount: number;
  followingCount: number;
}

/**
 * 프로필 조회 — profiles 직접 조회(기본) + 작품 목록.
 * 🔑 anon 은 profiles 직접 SELECT 막힘(42501) → 작품 조인으로 폴백(작품 있는 메이커만 공개).
 *    authenticated(본인·로그인 유저)는 profiles 직접 읽기 허용 → 작품 0개여도 프로필 표시.
 * 작품 0개 신규 유저의 "내 프로필" 404 버그 해결.
 */
export async function getProfileById(
  db: SupabaseClient,
  profileId: string,
): Promise<ProfileFull | null> {
  if (!isUuid(profileId)) return null; // 비 UUID → null(호출부 notFound, M-11)
  // 1) 작품 목록(최신순, LIST_CAP)
  const { data: postData, error: postErr } = await db
    .from('posts')
    .select(PROFILE_POST_SELECT)
    .eq('author_id', profileId)
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .limit(LIST_CAP);
  if (postErr) throw postErr;
  const rows = (postData ?? []) as unknown as RawProfilePost[];

  // 2) 프로필 기본정보 — profiles 직접 조회 시도(authenticated 가능). 실패/없으면 작품 조인 폴백.
  let nickname: string | null = null;
  let avatarUrl: string | null = null;
  let bio: string | null = null;
  let followerCount = 0;
  let followingCount = 0;

  const { data: prof } = await db
    .from('profiles')
    .select('nickname, avatar_url, bio, follower_count, following_count')
    .eq('id', profileId)
    .maybeSingle();

  if (prof) {
    const p = prof as {
      nickname: string;
      avatar_url: string | null;
      bio: string | null;
      follower_count: number;
      following_count: number;
    };
    nickname = p.nickname;
    avatarUrl = p.avatar_url ? safeUrl(p.avatar_url) : null;
    bio = p.bio;
    followerCount = p.follower_count ?? 0;
    followingCount = p.following_count ?? 0;
  } else if (rows.length > 0) {
    // anon 폴백 — 작품 조인의 author 에서 기본정보 추출
    const a = rows[0].author;
    nickname = a?.nickname ?? null;
    avatarUrl = a?.avatar_url ? safeUrl(a.avatar_url) : null;
    bio = a?.bio ?? null;
  }

  // 프로필도 없고 작품도 없으면 존재하지 않는 유저 → null
  if (nickname === null && rows.length === 0) return null;

  return {
    id: profileId,
    nickname: nickname ?? '(알 수 없음)',
    avatarUrl,
    bio,
    followerCount,
    followingCount,
    posts: rows.map(toPost),
  };
}

/** @deprecated getProfileById 사용. 작품 통한 공개 프로필(anon 폴백용 유지). */
export async function getProfileByAuthorPosts(
  db: SupabaseClient,
  authorId: string,
): Promise<PublicProfile | null> {
  return getProfileById(db, authorId);
}

export interface MyProfile {
  nickname: string;
  bio: string;
  avatarUrl: string | null;
  rankNotify: boolean;
}

/**
 * 내 프로필(편집·설정용). ⚠️ profiles 는 컬럼레벨 GRANT — 안전컬럼(nickname/avatar_url/bio
 * /follower_count 등)만 직접 SELECT 가능. rank_notify 는 GRANT 안 됨 → RPC my_rank_notify 분리(앱 계승).
 */
export async function getMyProfile(db: SupabaseClient): Promise<MyProfile | null> {
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return null;
  const { data, error } = await db
    .from('profiles')
    .select('nickname, bio, avatar_url') // 안전 컬럼만(rank_notify 제외)
    .eq('id', user.id)
    .maybeSingle(); // 신규 유저(프로필 행 미생성 타이밍)에 single()이 throw → maybeSingle
  if (error) throw error;
  if (!data) return null; // 행 없음 → 호출부가 ?. 로 graceful 처리
  const p = data as { nickname: string; bio: string | null; avatar_url: string | null };

  // rank_notify 는 RPC 로(컬럼 직접 SELECT 42501)
  let rankNotify = true;
  try {
    const { data: rn } = await db.rpc('my_rank_notify');
    if (typeof rn === 'boolean') rankNotify = rn;
  } catch {
    /* 실패 시 기본 true */
  }

  return {
    nickname: p.nickname,
    bio: p.bio ?? '',
    avatarUrl: p.avatar_url ? safeUrl(p.avatar_url) : null,
    rankNotify,
  };
}

/** 프로필 수정(닉네임·소개·아바타). 앱 profileService.update 계승. */
export async function updateProfile(
  db: SupabaseClient,
  input: { nickname: string; bio: string; avatarUrl?: string | null },
): Promise<void> {
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) throw new Error('로그인이 필요해요.');

  // 서버 경계 검증(M-03: 생성과 동일하게 수정도 trim 후 길이·필수 검증)
  const nickname = input.nickname.trim();
  if (nickname.length < 1 || nickname.length > LIMITS.nickname) {
    throw new Error(`닉네임은 1~${LIMITS.nickname}자로 입력해주세요.`);
  }
  const bio = input.bio.trim();
  if (bio.length > LIMITS.bio) throw new Error(`소개는 ${LIMITS.bio}자 이하로 입력해주세요.`);

  const patch: Record<string, unknown> = { nickname, bio };

  // 아바타 검증(M-02: 외부 추적 URL 저장 차단).
  // 기존 값과 다른 새 아바타만 소유 검증(OAuth 제공 기존 아바타 유지는 재검증 안 함).
  if (input.avatarUrl !== undefined) {
    const { data: before } = await db
      .from('profiles')
      .select('avatar_url')
      .eq('id', user.id)
      .maybeSingle();
    const prevAvatar = (before as { avatar_url: string | null } | null)?.avatar_url ?? null;
    if (input.avatarUrl && input.avatarUrl !== prevAvatar) {
      // 새로 설정하는 아바타는 본인 Storage 업로드 경로만 허용(thumbnails 버킷 공유).
      if (!isOwnedThumbnailUrl(db, input.avatarUrl, user.id)) {
        throw new Error('올바르지 않은 프로필 사진이에요.');
      }
    }
    patch.avatar_url = input.avatarUrl;
  }

  const { error } = await db.from('profiles').update(patch).eq('id', user.id);
  if (error) throw error;
}

/** 랭킹 알림 수신 토글(setRankNotify 계승). */
export async function setRankNotify(db: SupabaseClient, on: boolean): Promise<void> {
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) throw new Error('로그인이 필요해요.');
  const { error } = await db.from('profiles').update({ rank_notify: on }).eq('id', user.id);
  if (error) throw error;
}

/** 로그인 provider(연결 계정 표시용). */
export async function getProvider(db: SupabaseClient): Promise<string | null> {
  const {
    data: { user },
  } = await db.auth.getUser();
  return (user?.app_metadata?.provider as string) ?? null;
}

/** 계정 삭제 — delete-account Edge Function(JWT 인증). 되돌릴 수 없음. */
export async function deleteAccount(db: SupabaseClient): Promise<void> {
  const { error } = await db.functions.invoke('delete-account', { body: {} });
  if (error) throw error;
}

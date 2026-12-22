/**
 * @vibelab/core — 팔로우 (client 주입형). 앱 follow.ts 계승.
 */
import type { SupabaseClient } from '@supabase/supabase-js';

export interface FollowUser {
  id: string;
  nickname: string;
  avatarUrl: string | null;
}

type RawFollowRow = {
  other: { id: string; nickname: string; avatar_url: string | null } | null;
};

/**
 * 팔로워/팔로잉 목록 — follows→profiles FK 조인(앱 follow._list 계승).
 * followers: 나를 팔로우하는 사람(following_id=userId, other=follower).
 * following: 내가 팔로우하는 사람(follower_id=userId, other=following).
 */
export async function listFollows(
  db: SupabaseClient,
  userId: string,
  kind: 'followers' | 'following',
): Promise<FollowUser[]> {
  const filterCol = kind === 'followers' ? 'following_id' : 'follower_id';
  const fkHint =
    kind === 'followers'
      ? 'profiles!follows_follower_id_fkey'
      : 'profiles!follows_following_id_fkey';
  const { data, error } = await db
    .from('follows')
    .select(`other:${fkHint}(id, nickname, avatar_url)`)
    .eq(filterCol, userId)
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw error;
  return ((data ?? []) as unknown as RawFollowRow[])
    .map((r) => r.other)
    .filter((o): o is NonNullable<RawFollowRow['other']> => !!o)
    .map((o) => ({ id: o.id, nickname: o.nickname, avatarUrl: o.avatar_url }));
}

/** 대상 팔로우 여부. */
export async function isFollowing(db: SupabaseClient, targetId: string): Promise<boolean> {
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return false;
  const { data, error } = await db
    .from('follows')
    .select('following_id')
    .match({ follower_id: user.id, following_id: targetId })
    .maybeSingle();
  if (error) throw error;
  return !!data;
}

/** 팔로우 토글 — 새 상태(following) 반환. duplicate(23505)는 삼킴(이미 팔로우 → 성공취급). */
export async function toggleFollow(
  db: SupabaseClient,
  targetId: string,
  currentlyFollowing: boolean,
): Promise<boolean> {
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) throw new Error('로그인이 필요해요.');
  if (user.id === targetId) throw new Error('자신은 팔로우할 수 없어요.');

  if (currentlyFollowing) {
    const { error } = await db
      .from('follows')
      .delete()
      .match({ follower_id: user.id, following_id: targetId });
    if (error) throw error;
    return false;
  }
  const { error } = await db
    .from('follows')
    .insert({ follower_id: user.id, following_id: targetId });
  // 중복 삽입(이미 팔로우)은 에러로 띄우지 않음 — 23505 코드로 판별(메시지보다 안정적).
  if (error && error.code !== '23505') throw error;
  return true;
}

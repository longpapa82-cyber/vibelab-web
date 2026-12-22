/**
 * @vibelab/core — 모더레이션(신고·차단, client 주입형). 앱 moderation.ts 계승.
 * dedup(23505)은 삼킴(이미 신고/차단을 에러로 안 띄움). self-report/block 코드 throw.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { LIMITS } from './validation';

function isDuplicate(error: { code?: string } | null): boolean {
  return error?.code === '23505';
}

async function requireUser(db: SupabaseClient): Promise<string> {
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) throw new Error('로그인이 필요해요.');
  return user.id;
}

function assertReason(reason: string): void {
  const n = reason.trim().length;
  if (n < 1 || n > LIMITS.reason) throw new Error(`신고 사유는 1~${LIMITS.reason}자로 입력해주세요.`);
}

export async function reportPost(db: SupabaseClient, postId: string, reason: string): Promise<void> {
  const uid = await requireUser(db);
  assertReason(reason);
  const { error } = await db
    .from('reports')
    .insert({ reporter_id: uid, target_type: 'post', target_id: postId, reason });
  if (error && !isDuplicate(error)) throw error; // 중복 신고는 성공취급
}

export async function reportComment(
  db: SupabaseClient,
  commentId: string,
  reason: string,
): Promise<void> {
  const uid = await requireUser(db);
  assertReason(reason);
  const { error } = await db
    .from('reports')
    .insert({ reporter_id: uid, target_type: 'comment', target_id: commentId, reason });
  if (error && !isDuplicate(error)) throw error;
}

export async function reportUser(
  db: SupabaseClient,
  targetUserId: string,
  reason: string,
): Promise<void> {
  const uid = await requireUser(db);
  if (uid === targetUserId) throw new Error('자신을 신고할 수 없어요.'); // self 방지(코드)
  assertReason(reason);
  const { error } = await db
    .from('reports')
    .insert({ reporter_id: uid, target_type: 'user', target_id: targetUserId, reason });
  if (error && !isDuplicate(error)) throw error;
}

export async function blockMaker(db: SupabaseClient, authorId: string): Promise<void> {
  const uid = await requireUser(db);
  if (uid === authorId) throw new Error('자신을 차단할 수 없어요.'); // self 방지(코드+DB CHECK)
  const { error } = await db.from('blocks').insert({ blocker_id: uid, blocked_id: authorId });
  if (error && !isDuplicate(error)) throw error; // 이미 차단은 성공취급
}

export async function unblock(db: SupabaseClient, blockedId: string): Promise<void> {
  const uid = await requireUser(db);
  const { error } = await db.from('blocks').delete().match({ blocker_id: uid, blocked_id: blockedId });
  if (error) throw error;
}

export interface BlockedMaker {
  id: string;
  nickname: string;
  avatarUrl: string | null;
  blockedAt: string;
}

type RawBlockRow = {
  blocked_id: string;
  created_at: string;
  blocked: { nickname: string | null; avatar_url: string | null } | null;
};

/**
 * 내가 차단한 메이커 목록(최신순). blocks → profiles 조인으로 닉네임/아바타 확보.
 * 로그인 유저 본인 차단만 RLS 로 보이므로 blocker_id 필터 불필요하나 명시(심층방어).
 * 차단 해제 UI 의 데이터 소스 — 이 목록 없이는 unblock 경로가 사용자에게 닫혀 있음.
 */
export async function listBlocked(db: SupabaseClient): Promise<BlockedMaker[]> {
  const uid = await requireUser(db);
  const { data, error } = await db
    .from('blocks')
    .select('blocked_id, created_at, blocked:profiles!blocks_blocked_id_fkey ( nickname, avatar_url )')
    .eq('blocker_id', uid)
    .order('created_at', { ascending: false });
  if (error) throw error;
  const rows = (data ?? []) as unknown as RawBlockRow[];
  return rows.map((r) => ({
    id: r.blocked_id,
    nickname: r.blocked?.nickname ?? '(알 수 없음)',
    avatarUrl: r.blocked?.avatar_url ?? null,
    blockedAt: r.created_at,
  }));
}

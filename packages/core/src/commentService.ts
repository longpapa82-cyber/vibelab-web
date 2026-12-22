/**
 * @vibelab/core — 댓글 읽기 서비스 (client 주입형, 공개 anon).
 * Phase 1 범위: 읽기만. 댓글 쓰기/좋아요는 Phase 3(인증).
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { COMMENT_SELECT } from './select';
import { toComment } from './mappers';
import type { RawComment, Comment } from './types';

/** 작품의 댓글 목록(최신순). 공개 읽기 — anon 가능(comments SELECT 전체 허용). */
export async function listComments(db: SupabaseClient, postId: string): Promise<Comment[]> {
  const { data, error } = await db
    .from('comments')
    .select(COMMENT_SELECT)
    .eq('post_id', postId)
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw error;
  return ((data ?? []) as unknown as RawComment[]).map(toComment);
}

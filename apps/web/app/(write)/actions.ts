'use server';

/**
 * 쓰기 서버 액션 — 각 쓰기를 getUser 가드(래퍼 독립, 심층방어) + core 호출로 래핑.
 * RLS 가 최종방어. PostgREST 에러는 core 가 throw → 여기서 catch 해 메시지화.
 */
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import {
  createPost,
  updatePost,
  deletePost,
  toggleLike,
  toggleSave,
  addComment,
  deleteComment,
  toggleCommentLike,
  type PostInput,
} from '@vibelab/core/postService';
import { removeByUrl, isOwnedThumbnailUrl } from '@vibelab/core/uploadService';
import { toggleFollow } from '@vibelab/core/followService';
import {
  reportPost,
  reportComment,
  reportUser,
  blockMaker,
  unblock,
} from '@vibelab/core/moderationService';
import type { Comment } from '@vibelab/core/types';

type Result<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };

function msg(e: unknown, fallback: string): string {
  return e instanceof Error ? e.message : fallback;
}

async function requireAuth() {
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  return { db, user };
}

export async function createPostAction(input: PostInput): Promise<Result<{ id: string }>> {
  try {
    const { db, user } = await requireAuth();
    if (!user) return { ok: false, error: '로그인이 필요해요.' };
    try {
      const post = await createPost(db, input);
      revalidatePath('/');
      return { ok: true, data: { id: post.id } };
    } catch (e) {
      // DB insert 실패 시 방금 올린 썸네일 고아 정리(#20).
      // 본인 소유 썸네일만 삭제(IDOR 방어 — 공격자가 남의 URL로 삭제 유도 차단).
      // removeByUrl 내부에도 소유 검증이 있으나 호출부에서도 명시(심층 방어).
      if (input.img && isOwnedThumbnailUrl(db, input.img, user.id)) {
        await removeByUrl(db, input.img);
      }
      throw e;
    }
  } catch (e) {
    return { ok: false, error: msg(e, '작품 등록에 실패했어요.') };
  }
}

export async function updatePostAction(
  postId: string,
  input: PostInput,
): Promise<Result<{ id: string }>> {
  try {
    const { db, user } = await requireAuth();
    if (!user) return { ok: false, error: '로그인이 필요해요.' };
    const post = await updatePost(db, postId, input);
    revalidatePath('/');
    revalidatePath(`/post/${postId}`);
    return { ok: true, data: { id: post.id } };
  } catch (e) {
    return { ok: false, error: msg(e, '작품 수정에 실패했어요.') };
  }
}

export async function deletePostAction(postId: string): Promise<Result> {
  try {
    const { db, user } = await requireAuth();
    if (!user) return { ok: false, error: '로그인이 필요해요.' };
    await deletePost(db, postId, user.id); // 본인 작품만 삭제(서버 소유권 가드)
    revalidatePath('/'); // 홈 피드에서 삭제된 작품 제거(필요). /post/{id} 는 삭제 후 404 라 재검증 불필요.
    return { ok: true };
  } catch (e) {
    return { ok: false, error: msg(e, '작품 삭제에 실패했어요.') };
  }
}

export async function toggleLikeAction(postId: string, liked: boolean): Promise<Result> {
  try {
    const { db, user } = await requireAuth();
    if (!user) return { ok: false, error: '로그인이 필요해요.' };
    await toggleLike(db, postId, liked);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: msg(e, '처리에 실패했어요.') };
  }
}

export async function toggleSaveAction(postId: string, saved: boolean): Promise<Result> {
  try {
    const { db, user } = await requireAuth();
    if (!user) return { ok: false, error: '로그인이 필요해요.' };
    await toggleSave(db, postId, saved);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: msg(e, '처리에 실패했어요.') };
  }
}

export async function addCommentAction(postId: string, body: string): Promise<Result<Comment>> {
  try {
    const { db, user } = await requireAuth();
    if (!user) return { ok: false, error: '로그인이 필요해요.' };
    const comment = await addComment(db, postId, body);
    // revalidatePath 제거(성능): CommentsSection 이 서버 반환 댓글을 낙관적으로 즉시 반영하고,
    // 상세 페이지는 ISR revalidate=60 으로 주기 갱신되므로 동기 재생성 대기가 불필요.
    return { ok: true, data: comment };
  } catch (e) {
    return { ok: false, error: msg(e, '댓글 작성에 실패했어요.') };
  }
}

export async function deleteCommentAction(commentId: string, postId: string): Promise<Result> {
  // postId 는 호출부 시그니처 유지를 위해 받되, revalidate 는 하지 않음(낙관적 삭제 + ISR 60s).
  void postId;
  try {
    const { db, user } = await requireAuth();
    if (!user) return { ok: false, error: '로그인이 필요해요.' };
    await deleteComment(db, commentId, user.id); // 본인 댓글만 삭제(서버 소유권 가드)
    return { ok: true };
  } catch (e) {
    return { ok: false, error: msg(e, '댓글 삭제에 실패했어요.') };
  }
}

export async function toggleCommentLikeAction(commentId: string, liked: boolean): Promise<Result> {
  try {
    const { db, user } = await requireAuth();
    if (!user) return { ok: false, error: '로그인이 필요해요.' };
    await toggleCommentLike(db, commentId, liked);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: msg(e, '처리에 실패했어요.') };
  }
}

export async function toggleFollowAction(
  targetId: string,
  currentlyFollowing: boolean,
): Promise<Result<{ following: boolean }>> {
  try {
    const { db, user } = await requireAuth();
    if (!user) return { ok: false, error: '로그인이 필요해요.' };
    const following = await toggleFollow(db, targetId, currentlyFollowing);
    revalidatePath(`/u/${targetId}`);
    return { ok: true, data: { following } };
  } catch (e) {
    return { ok: false, error: msg(e, '처리에 실패했어요.') };
  }
}

export async function reportAction(
  target: { type: 'post' | 'comment' | 'user'; id: string },
  reason: string,
): Promise<Result> {
  try {
    const { db, user } = await requireAuth();
    if (!user) return { ok: false, error: '로그인이 필요해요.' };
    if (target.type === 'post') await reportPost(db, target.id, reason);
    else if (target.type === 'comment') await reportComment(db, target.id, reason);
    else await reportUser(db, target.id, reason);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: msg(e, '신고에 실패했어요.') };
  }
}

export async function blockAction(authorId: string): Promise<Result> {
  try {
    const { db, user } = await requireAuth();
    if (!user) return { ok: false, error: '로그인이 필요해요.' };
    await blockMaker(db, authorId);
    revalidatePath('/');
    return { ok: true };
  } catch (e) {
    return { ok: false, error: msg(e, '차단에 실패했어요.') };
  }
}

export async function unblockAction(blockedId: string): Promise<Result> {
  try {
    const { db, user } = await requireAuth();
    if (!user) return { ok: false, error: '로그인이 필요해요.' };
    await unblock(db, blockedId);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: msg(e, '차단 해제에 실패했어요.') };
  }
}

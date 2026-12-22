'use client';

/**
 * 댓글 목록 — 상대시각(클라), 좋아요 토글, 본인 댓글 삭제. Phase 3 상호작용.
 */
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Comment } from '@vibelab/core/types';
import { useAgo } from '@/lib/usePostDisplay';
import { useAuth } from '@/app/providers';
import { deleteCommentAction, toggleCommentLikeAction } from '@/app/(write)/actions';

function initial(name: string): string {
  return (name.trim()[0] ?? '?').toUpperCase();
}

function CommentRow({
  c,
  postId,
  likedInit,
  onDelete,
  flash,
}: {
  c: Comment;
  postId: string;
  likedInit: boolean;
  onDelete?: (id: string, run: () => Promise<{ ok: boolean }>) => void;
  flash?: boolean;
}) {
  const router = useRouter();
  const { user } = useAuth();
  const ago = useAgo(c.createdAt);
  const [liked, setLiked] = useState(likedInit);
  const [likes, setLikes] = useState(c.likes);
  const [likePending, setLikePending] = useState(false);

  const isOwner = user?.id === c.authorId;

  async function onLike() {
    if (!user) {
      router.push(`/login?next=/post/${postId}`);
      return;
    }
    if (likePending) return;
    const prev = { liked, likes };
    setLikePending(true);
    setLiked(!liked);
    setLikes(likes + (liked ? -1 : 1));
    try {
      const res = await toggleCommentLikeAction(c.id, prev.liked);
      if (!res.ok) {
        setLiked(prev.liked);
        setLikes(prev.likes);
      }
    } catch {
      setLiked(prev.liked);
      setLikes(prev.likes);
    } finally {
      setLikePending(false);
    }
  }

  function handleDelete() {
    // confirm 제거 — 모바일 인앱 브라우저서 confirm 이 무시/차단돼 삭제가 '무반응'으로 보이는 문제.
    // 파괴적이지만 낙관적 복원(서버 실패 시 되돌림)이 있어 즉시 삭제가 안전·반응성↑.
    onDelete?.(c.id, () => deleteCommentAction(c.id, postId));
  }

  return (
    <li id={`cm-${c.id}`} className={`cm${flash ? ' cm-flash' : ''}`}>
      <span className="cm-avatar" aria-hidden>
        {c.userImg ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={c.userImg} alt="" width={28} height={28} />
        ) : (
          initial(c.user)
        )}
      </span>
      <div className="cm-body">
        <div className="cm-head">
          <span className="cm-user">{c.user}</span>
          <span className="cm-ago" suppressHydrationWarning>
            {ago}
          </span>
        </div>
        <p className="cm-text">{c.body}</p>
        <div className="cm-actions">
          <button
            type="button"
            className={`cm-like${liked ? ' cm-liked' : ''}`}
            onClick={onLike}
            disabled={likePending}
            aria-pressed={liked}
          >
            ♥ {likes > 0 ? likes : ''}
          </button>
          {isOwner ? (
            <button type="button" className="cm-del" onClick={handleDelete}>
              삭제
            </button>
          ) : null}
        </div>
      </div>
    </li>
  );
}

export function CommentList({
  comments,
  postId,
  likedIds,
  onDelete,
  flashId,
}: {
  comments: Comment[];
  postId: string;
  likedIds: string[];
  onDelete?: (id: string, run: () => Promise<{ ok: boolean }>) => void;
  flashId?: string | null;
}) {
  const likedSet = new Set(likedIds);
  if (comments.length === 0) {
    return (
      <div className="cm-empty">
        <span className="cm-empty-icon" aria-hidden>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
          </svg>
        </span>
        <p className="cm-empty-title">아직 댓글이 없어요</p>
        <p className="cm-empty-sub">이 작품에 첫 응원 댓글을 남겨보세요.</p>
      </div>
    );
  }
  return (
    <ul className="cm-list">
      {comments.map((c) => (
        <CommentRow
          key={c.id}
          c={c}
          postId={postId}
          likedInit={likedSet.has(c.id)}
          onDelete={onDelete}
          flash={flashId === c.id}
        />
      ))}
    </ul>
  );
}

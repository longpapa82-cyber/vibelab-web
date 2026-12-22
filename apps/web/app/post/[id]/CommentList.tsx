'use client';

/**
 * 댓글 목록 — 상대시각(클라), 좋아요 토글, 본인 댓글 삭제. Phase 3 상호작용.
 */
import { useState, useTransition } from 'react';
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
  onDeleted,
  flash,
}: {
  c: Comment;
  postId: string;
  likedInit: boolean;
  onDeleted?: (id: string) => void;
  flash?: boolean;
}) {
  const router = useRouter();
  const { user } = useAuth();
  const ago = useAgo(c.createdAt);
  const [liked, setLiked] = useState(likedInit);
  const [likes, setLikes] = useState(c.likes);
  const [likePending, setLikePending] = useState(false);
  const [pending, startTransition] = useTransition();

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

  function onDelete() {
    if (!confirm('댓글을 삭제할까요?')) return;
    startTransition(async () => {
      const res = await deleteCommentAction(c.id, postId);
      if (res.ok) onDeleted?.(c.id); // 즉시 목록에서 제거(router.refresh 왕복 제거)
    });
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
            <button type="button" className="cm-del" onClick={onDelete} disabled={pending}>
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
  onDeleted,
  flashId,
}: {
  comments: Comment[];
  postId: string;
  likedIds: string[];
  onDeleted?: (id: string) => void;
  flashId?: string | null;
}) {
  const likedSet = new Set(likedIds);
  if (comments.length === 0) {
    return <p className="cm-empty">아직 댓글이 없어요. 첫 댓글을 남겨보세요.</p>;
  }
  return (
    <ul className="cm-list">
      {comments.map((c) => (
        <CommentRow
          key={c.id}
          c={c}
          postId={postId}
          likedInit={likedSet.has(c.id)}
          onDeleted={onDeleted}
          flash={flashId === c.id}
        />
      ))}
    </ul>
  );
}

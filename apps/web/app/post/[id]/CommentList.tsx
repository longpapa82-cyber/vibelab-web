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
    // confirm 은 지원 시에만(모바일 인앱 브라우저서 무시될 수 있어 삭제를 막지 않음)
    if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
      if (!window.confirm('댓글을 삭제할까요?')) return;
    }
    // 부모가 낙관적으로 즉시 제거 + 서버 실패 시 복원(모바일 반응성 확보)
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
          onDelete={onDelete}
          flash={flashId === c.id}
        />
      ))}
    </ul>
  );
}

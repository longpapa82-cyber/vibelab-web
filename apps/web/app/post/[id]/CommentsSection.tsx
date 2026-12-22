'use client';

/**
 * 댓글 섹션 — 작성·목록을 하나의 클라이언트 컴포넌트로 묶어 낙관적 업데이트.
 * 작성/삭제 즉시 로컬 state 반영(서버 응답으로 확정) → router.refresh 왕복 제거(즉각 반영).
 * 작성 후 새 댓글로 스크롤 + 하이라이트(등록 확인 쉽게).
 */
import { useState, useRef, useEffect } from 'react';
import type { Comment } from '@vibelab/core/types';
import { CommentComposer } from './CommentComposer';
import { CommentList } from './CommentList';

export function CommentsSection({
  postId,
  initialComments,
  likedIds,
}: {
  postId: string;
  initialComments: Comment[];
  likedIds: string[];
}) {
  const [comments, setComments] = useState(initialComments);
  const [flashId, setFlashId] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // 새 댓글이 추가되면 그 위치로 스크롤 + 잠깐 하이라이트
  useEffect(() => {
    if (!flashId) return;
    const el = document.getElementById(`cm-${flashId}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const t = setTimeout(() => setFlashId(null), 1600);
    return () => clearTimeout(t);
  }, [flashId]);

  function onAdded(c: Comment) {
    setComments((prev) => [...prev, c]);
    setFlashId(c.id); // 스크롤·하이라이트 트리거
  }
  function onDeleted(id: string) {
    setComments((prev) => prev.filter((c) => c.id !== id));
  }

  return (
    <div ref={listRef}>
      <h2 className="pd-comments-title">댓글 {comments.length}</h2>
      <CommentComposer postId={postId} onAdded={onAdded} />
      <CommentList
        comments={comments}
        postId={postId}
        likedIds={likedIds}
        onDeleted={onDeleted}
        flashId={flashId}
      />
    </div>
  );
}

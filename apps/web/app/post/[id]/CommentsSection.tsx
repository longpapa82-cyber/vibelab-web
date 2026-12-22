'use client';

/**
 * 댓글 섹션 — 작성·목록을 하나의 클라이언트 컴포넌트로 묶어 낙관적 업데이트.
 * 작성/삭제 즉시 로컬 state 반영(서버 응답으로 확정) → router.refresh 왕복 제거(즉각 반영).
 */
import { useState } from 'react';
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

  // 작성 성공 시 서버가 반환한 실제 댓글을 목록 맨 위/아래에 즉시 추가(낙관적)
  function onAdded(c: Comment) {
    setComments((prev) => [...prev, c]);
  }
  // 삭제 성공 시 즉시 제거
  function onDeleted(id: string) {
    setComments((prev) => prev.filter((c) => c.id !== id));
  }

  return (
    <>
      <h2 className="pd-comments-title">댓글 {comments.length}</h2>
      <CommentComposer postId={postId} onAdded={onAdded} />
      <CommentList
        comments={comments}
        postId={postId}
        likedIds={likedIds}
        onDeleted={onDeleted}
      />
    </>
  );
}

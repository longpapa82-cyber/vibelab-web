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
    // 서버 정렬(최신순)과 일치하도록 맨 위에 추가(재진입 시 순서 일관)
    setComments((prev) => [c, ...prev]);
    setFlashId(c.id); // 스크롤·하이라이트 트리거
  }

  // 낙관적 삭제 — 즉시 제거, 서버 액션 실행, 실패 시 원위치 복원.
  // confirm 의존·서버 왕복 대기를 없애 모바일 무반응 해소.
  function onDelete(id: string, run: () => Promise<{ ok: boolean }>) {
    const snapshot = comments;
    setComments((prev) => prev.filter((c) => c.id !== id));
    // 삭제로 콘텐츠가 짧아지면 스크롤 위치가 문서 끝보다 아래로 남아 하단 여백이 생긴다.
    // DOM 반영 후(다음 프레임) 끝을 넘어선 스크롤이면 끝으로 당겨 여백 제거.
    requestAnimationFrame(() => {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      if (window.scrollY > maxScroll) {
        window.scrollTo({ top: Math.max(0, maxScroll), behavior: 'smooth' });
      }
    });
    run().then((res) => {
      if (!res.ok) setComments(snapshot); // 실패 시 복원
    });
  }

  return (
    <div ref={listRef}>
      <h2 className="pd-comments-title">댓글 {comments.length}</h2>
      <CommentComposer postId={postId} onAdded={onAdded} />
      <CommentList
        comments={comments}
        postId={postId}
        likedIds={likedIds}
        onDelete={onDelete}
        flashId={flashId}
      />
    </div>
  );
}

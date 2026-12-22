'use client';

/**
 * 댓글 작성 — 로그인 시 입력, 비로그인은 로그인 유도.
 * 작성 성공 시 onAdded 로 부모에 즉시 반영(낙관적, router.refresh 왕복 제거).
 */
import { useState, useRef, useTransition } from 'react';
import { useAuth } from '@/app/providers';
import type { Comment } from '@vibelab/core/types';
import { addCommentAction } from '@/app/(write)/actions';

const COMMENT_MAX = 1000;

export function CommentComposer({
  postId,
  onAdded,
}: {
  postId: string;
  onAdded?: (c: Comment) => void;
}) {
  const { user } = useAuth();
  const [body, setBody] = useState('');
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();
  const taRef = useRef<HTMLTextAreaElement>(null);

  // 입력창은 문서 흐름 그대로 둔다(position:fixed 미사용).
  //   fixed 로 키보드 위에 띄우면 iOS keyboard panning 중 바와 문서가 다른 속도로 움직여
  //   바 아래/주변으로 뒤 콘텐츠가 비치는 문제가 구조적으로 발생했음(여러 방식 모두 실패).
  //   흐름 배치로 두면 포커스 시 iOS 가 입력창을 자동으로 보이게 스크롤 → 비침/틈 원천 없음.

  if (!user) {
    return (
      <div className="cm-login">
        <p className="cm-login-text">로그인하고 이 작품에 응원 댓글을 남겨보세요.</p>
        <a href={`/login?next=/post/${postId}`} className="cm-login-btn">
          로그인하고 댓글 쓰기
        </a>
      </div>
    );
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const text = body.trim();
    if (!text) return;
    startTransition(async () => {
      const res = await addCommentAction(postId, text);
      if (res.ok && res.data) {
        setBody('');
        onAdded?.(res.data); // 서버가 반환한 실제 댓글을 즉시 목록에 반영
      } else if (!res.ok) {
        setError(res.error);
      }
    });
  }

  return (
    <form onSubmit={submit} className="cm-composer">
      <textarea
        ref={taRef}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        maxLength={COMMENT_MAX}
        rows={2}
        placeholder="댓글을 남겨보세요"
        aria-label="댓글 입력"
        className="cm-input"
        name="comment"
        autoComplete="off"
        autoCorrect="on"
        autoCapitalize="sentences"
        spellCheck
      />
      {error ? <p className="auth-error">{error}</p> : null}
      <div className="cm-submit-row">
        <button type="submit" disabled={pending || !body.trim()} className="cm-submit">
          {pending ? '작성 중…' : '댓글 작성'}
        </button>
      </div>
    </form>
  );
}

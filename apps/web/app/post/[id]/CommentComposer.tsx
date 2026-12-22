'use client';

/**
 * 댓글 작성 — 로그인 시 입력, 비로그인은 로그인 유도.
 * 작성 성공 시 onAdded 로 부모에 즉시 반영(낙관적, router.refresh 왕복 제거).
 */
import { useState, useTransition } from 'react';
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
    <form onSubmit={submit} style={{ marginBottom: '1.25rem' }}>
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        maxLength={COMMENT_MAX}
        rows={2}
        placeholder="댓글을 남겨보세요"
        aria-label="댓글 입력"
        style={{
          width: '100%',
          fontFamily: 'var(--font-body)',
          fontSize: '0.95rem',
          padding: '10px 12px',
          border: '1px solid var(--color-border-hi)',
          borderRadius: 'var(--radius)',
          resize: 'vertical',
          letterSpacing: 0,
        }}
      />
      {error ? <p className="auth-error">{error}</p> : null}
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
        <button
          type="submit"
          disabled={pending || !body.trim()}
          style={{
            background: 'var(--color-solid-btn)',
            color: 'var(--color-white)',
            fontWeight: 600,
            padding: '9px 18px',
            border: 'none',
            borderRadius: 'var(--radius)',
            cursor: 'pointer',
            opacity: pending || !body.trim() ? 0.5 : 1,
          }}
        >
          {pending ? '작성 중…' : '댓글 작성'}
        </button>
      </div>
    </form>
  );
}

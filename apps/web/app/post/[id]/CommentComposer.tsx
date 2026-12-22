'use client';

/**
 * 댓글 작성 — 로그인 시 입력, 비로그인은 로그인 유도.
 * 작성 성공 시 onAdded 로 부모에 즉시 반영(낙관적, router.refresh 왕복 제거).
 */
import { useState, useRef, useTransition, useEffect } from 'react';
import { useAuth } from '@/app/providers';
import type { Comment } from '@vibelab/core/types';
import { addCommentAction } from '@/app/(write)/actions';

const COMMENT_MAX = 1000;

// 키보드가 떴다고 판단하는 최소 뷰포트 축소량(px).
// 주소창 접힘/스크롤로 인한 작은 변화와 키보드 등장을 구분한다.
const KEYBOARD_MIN_SHRINK = 150;

// textarea 아래쪽이 키보드 위로 이 여백만큼만 떨어지도록 스크롤한다(작게 — 과한 스크롤 방지).
const SCROLL_GAP = 8;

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
  // 포커스 당시의 레이아웃 뷰포트 높이 — 키보드 등장으로 얼마나 줄었는지 비교 기준.
  const baseHeightRef = useRef(0);

  // visualViewport 리스너는 언마운트 시 반드시 해제(중복 등록·누수 방지).
  useEffect(() => {
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    if (!vv) return;
    return () => vv.removeEventListener('resize', onViewportResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * 키보드 등장으로 가려진 textarea를 보이는 영역 안으로 스크롤할지 결정한다.
   *
   * @param textareaBottom  textarea 하단의 화면 기준 y좌표 (getBoundingClientRect().bottom)
   * @param visibleBottom   키보드에 가리지 않은 '보이는 영역'의 하단 y좌표
   *                        (visualViewport.offsetTop + visualViewport.height)
   * @returns  스크롤이 필요하면 아래로 내려야 할 픽셀 수(양수), 필요 없으면 0.
   */
  function scrollAmountToReveal(textareaBottom: number, visibleBottom: number): number {
    // textarea 하단이 보이는 영역에 실제로 가려졌을 때만 스크롤(이미 보이면 0 — 과한 스크롤 방지).
    // 가려진 양만큼 + 작은 여백(SCROLL_GAP)만 내려 textarea 하단이 키보드 바로 위에 딱 붙게.
    const hidden = textareaBottom - visibleBottom;
    return hidden > 0 ? hidden + SCROLL_GAP : 0;
  }

  function onViewportResize() {
    const vv = window.visualViewport;
    const ta = taRef.current;
    if (!vv || !ta) return;
    // 키보드 등장 판별: 포커스 기준 높이 대비 의미있게 줄었는가.
    const shrink = baseHeightRef.current - vv.height;
    if (shrink < KEYBOARD_MIN_SHRINK) return;

    const rect = ta.getBoundingClientRect();
    const visibleBottom = vv.offsetTop + vv.height;
    const delta = scrollAmountToReveal(rect.bottom, visibleBottom);
    if (delta > 0) window.scrollBy({ top: delta, behavior: 'smooth' });
  }

  // 모바일 키보드가 올라올 때 입력창이 가려지지 않게 —
  // 포커스 시점 뷰포트 높이를 기준으로 잡고, 키보드 등장(resize)을 감지해 스크롤.
  function onFocus() {
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    if (!vv) {
      // visualViewport 미지원(구형 브라우저) 폴백: 기존 방식 유지.
      setTimeout(() => {
        taRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 300);
      return;
    }
    baseHeightRef.current = vv.height;
    // 리스너를 중복 없이 한 번만 등록(제거 후 재등록).
    vv.removeEventListener('resize', onViewportResize);
    vv.addEventListener('resize', onViewportResize);
  }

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
        ref={taRef}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        onFocus={onFocus}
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
          // 포커스 outline 을 요소 안쪽에 그려 full-width 입력이 뷰포트를 넘기지 않게
          // (전역 :focus-visible 의 outline-offset:3px 가 가로 overflow 를 유발하던 문제).
          outlineOffset: '-2px',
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

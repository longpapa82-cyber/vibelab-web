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

// 키보드가 떴다고 판단하는 최소 뷰포트 축소량(px) — 주소창 접힘 등 작은 변화와 구분.
const KEYBOARD_MIN_SHRINK = 150;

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
  const formRef = useRef<HTMLFormElement>(null);
  // 입력 영역이 차지하던 높이 — 고정(fixed) 전환 시 그 자리에 placeholder 공간을 둬 레이아웃 점프 방지.
  const [pinnedHeight, setPinnedHeight] = useState(0);
  // 키보드 위 고정 여부 + 키보드 높이(bottom 오프셋). 스크롤 추측 대신 레이아웃으로 위치 제어.
  const [pinned, setPinned] = useState(false);
  const [kbHeight, setKbHeight] = useState(0);

  // visualViewport resize → 키보드 높이 계산해 form 을 키보드 바로 위에 고정.
  // 스크롤을 전혀 건드리지 않으므로 iOS 자동스크롤·내 스크롤이 충돌해 생기던 '가려짐/과한 간격' 양극단 제거.
  useEffect(() => {
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    if (!vv) return;
    function onResize() {
      if (!vv) return;
      // 키보드 높이 = 레이아웃 뷰포트 - (보이는 영역 하단). 작으면 키보드 없음으로 간주.
      const kb = window.innerHeight - (vv.height + vv.offsetTop);
      if (kb >= KEYBOARD_MIN_SHRINK) {
        setKbHeight(kb);
        setPinned((prev) => {
          if (!prev && formRef.current) setPinnedHeight(formRef.current.offsetHeight);
          return true;
        });
      } else {
        setPinned(false);
        setKbHeight(0);
      }
    }
    vv.addEventListener('resize', onResize);
    return () => vv.removeEventListener('resize', onResize);
  }, []);

  function onBlur() {
    // 포커스 해제 시 고정 해제(키보드 내려감). resize 로도 처리되지만 즉시 복귀 보장.
    setPinned(false);
    setKbHeight(0);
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
    <>
      {/* 고정 전환 시 원래 자리에 같은 높이의 빈 공간을 둬 콘텐츠가 위로 점프하지 않게. */}
      {pinned ? <div aria-hidden style={{ height: pinnedHeight }} /> : null}
      <form
        ref={formRef}
        onSubmit={submit}
        className={pinned ? 'cm-composer cm-composer--pinned' : 'cm-composer'}
        style={pinned ? { bottom: kbHeight } : undefined}
      >
        <textarea
          ref={taRef}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onBlur={onBlur}
          maxLength={COMMENT_MAX}
          rows={2}
          placeholder="댓글을 남겨보세요"
          aria-label="댓글 입력"
          className="cm-input"
        />
        {error ? <p className="auth-error">{error}</p> : null}
        <div className="cm-submit-row">
          <button type="submit" disabled={pending || !body.trim()} className="cm-submit">
            {pending ? '작성 중…' : '댓글 작성'}
          </button>
        </div>
      </form>
    </>
  );
}

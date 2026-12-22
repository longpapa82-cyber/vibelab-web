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
  const focusedRef = useRef(false);
  // 입력 영역이 차지하던 높이 — 고정 전환 시 그 자리에 placeholder 공간을 둬 레이아웃 점프 방지.
  const [pinnedHeight, setPinnedHeight] = useState(0);
  // 고정 여부 + 보이는 영역 하단 오프셋(키보드 윗면까지의 높이).
  const [pinned, setPinned] = useState(false);
  const [bottomOffset, setBottomOffset] = useState(0);

  // 포커스되면 form 을 '보이는 영역(visual viewport) 하단'에 고정한다.
  //   - '키보드 열림 감지'(innerHeight vs vv.height)를 쓰지 않는다: iOS 버전에 따라
  //     innerHeight 가 키보드만큼 줄어 감지가 항상 거짓이 되는 기기가 있어 고정이 트리거되지 않았음.
  //     포커스 자체를 트리거로 삼아 확실히 고정한다.
  //   - 위치는 bottom = innerHeight - (offsetTop + vv.height). vv.resize/scroll + window
  //     이벤트를 모두 구독해 뷰포트가 움직여도 bottom 을 매 프레임 최신화(stale 제거).
  useEffect(() => {
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    if (!vv) return;
    let raf = 0;

    const update = () => {
      raf = 0;
      if (!focusedRef.current) {
        setPinned(false);
        return;
      }
      if (formRef.current) setPinnedHeight(formRef.current.offsetHeight);
      setBottomOffset(Math.max(0, window.innerHeight - (vv.offsetTop + vv.height)));
      setPinned(true);
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };

    vv.addEventListener('resize', schedule);
    vv.addEventListener('scroll', schedule);
    window.addEventListener('resize', schedule);
    window.addEventListener('scroll', schedule, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      vv.removeEventListener('resize', schedule);
      vv.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('scroll', schedule);
    };
  }, []);

  function recompute() {
    const vv = window.visualViewport;
    if (!vv || !focusedRef.current) return;
    if (formRef.current) setPinnedHeight(formRef.current.offsetHeight);
    setBottomOffset(Math.max(0, window.innerHeight - (vv.offsetTop + vv.height)));
    setPinned(true);
  }

  function onFocus() {
    focusedRef.current = true;
    // 키보드 애니메이션 동안 여러 번 재평가(키보드가 올라오며 offsetTop/height 가 변함).
    requestAnimationFrame(recompute);
    const t1 = setTimeout(recompute, 150);
    const t2 = setTimeout(recompute, 350);
    // 정리는 blur 가 아니라 다음 포커스/언마운트에 맡기지 않도록 즉시 ref 에 보관 불필요(짧은 타이머).
    void t1;
    void t2;
  }

  function onBlur() {
    focusedRef.current = false;
    setPinned(false);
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
        style={pinned ? { bottom: bottomOffset } : undefined}
      >
        <textarea
          ref={taRef}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onFocus={onFocus}
          onBlur={onBlur}
          maxLength={COMMENT_MAX}
          rows={2}
          placeholder="댓글을 남겨보세요"
          aria-label="댓글 입력"
          className="cm-input"
          name="comment"
          // iOS 가 이 입력을 비밀번호/카드/주소로 오해해 QuickType 자동완성 바(열쇠·카드·
          // 위치 아이콘)를 띄우는 것을 줄이기 위한 힌트 — '일반 자유 텍스트'임을 명시.
          // (iOS 는 힌트를 제안으로만 취급하므로 완전 제거는 보장 못 하나 오해를 줄인다.)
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
    </>
  );
}

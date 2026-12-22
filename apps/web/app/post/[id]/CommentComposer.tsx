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
  const focusedRef = useRef(false);
  // 입력 영역이 차지하던 높이 — 고정(fixed) 전환 시 그 자리에 placeholder 공간을 둬 레이아웃 점프 방지.
  const [pinnedHeight, setPinnedHeight] = useState(0);
  // 키보드 위 고정 여부 + 보이는 영역 하단 오프셋(= 키보드 윗면까지의 높이).
  const [pinned, setPinned] = useState(false);
  const [bottomOffset, setBottomOffset] = useState(0);

  // visualViewport 로 form 을 '보이는 영역 하단(키보드 윗면)'에 고정.
  // 핵심 교정(codex 진단): offsetTop 은 resize 뿐 아니라 scroll/pan 으로도 바뀌므로
  //   vv.scroll + window scroll/resize 까지 구독해야 bottom 값이 stale 해지지 않는다.
  //   (resize 만 듣던 탓에 뷰포트가 움직이면 입력창이 뜨거나 가려지던 양극단 발생.)
  //   또 '키보드 열림' 판정(innerHeight vs vv.height)과 '위치' 계산(offsetTop+height)을 분리.
  useEffect(() => {
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    if (!vv) return;
    let raf = 0;

    const update = () => {
      raf = 0;
      // 키보드 열림 = 레이아웃 높이가 보이는 높이보다 의미있게 큼(offsetTop 무관하게 판정).
      const keyboardOpen = window.innerHeight - vv.height >= KEYBOARD_MIN_SHRINK;
      // 이 입력창에 포커스가 있고 키보드가 열렸을 때만 고정(다른 입력 키보드 오반응 방지).
      if (focusedRef.current && keyboardOpen) {
        if (formRef.current) setPinnedHeight(formRef.current.offsetHeight);
        // 고정 form 의 bottom = 레이아웃 뷰포트 하단에서 '보이는 영역 하단'까지의 거리.
        // 매 이벤트 재계산하므로 scroll/pan 으로 offsetTop 이 변해도 항상 최신값.
        setBottomOffset(window.innerHeight - (vv.offsetTop + vv.height));
        setPinned(true);
      } else {
        setPinned(false);
      }
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };

    update(); // 초기 측정(이미 키보드가 열린 채 진입한 경우 대비).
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

  function onFocus() {
    focusedRef.current = true;
    // 포커스 직후 키보드가 뜨기 전일 수 있으니 다음 프레임에 한 번 재평가.
    requestAnimationFrame(() => {
      const vv = window.visualViewport;
      if (!vv || !focusedRef.current) return;
      if (window.innerHeight - vv.height >= KEYBOARD_MIN_SHRINK) {
        if (formRef.current) setPinnedHeight(formRef.current.offsetHeight);
        setBottomOffset(window.innerHeight - (vv.offsetTop + vv.height));
        setPinned(true);
      }
    });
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

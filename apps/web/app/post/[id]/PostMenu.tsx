'use client';

/**
 * 작품 메뉴 — 본인 작품: 삭제 / 타인 작품: 신고·차단. 로그인 상태·소유에 따라 분기.
 */
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/app/providers';
import { deletePostAction, reportAction, blockAction } from '@/app/(write)/actions';
import './post-menu.css';

interface Props {
  postId: string;
  authorId: string;
}

export function PostMenu({ postId, authorId }: Props) {
  const router = useRouter();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'menu' | 'report'>('menu');
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState('');
  const [pending, startTransition] = useTransition();

  if (!user) return null; // 비로그인은 메뉴 없음(신고/차단은 로그인 필요)

  const isOwner = user.id === authorId;

  function onDelete() {
    if (!confirm('이 작품을 삭제할까요? 되돌릴 수 없어요.')) return;
    startTransition(async () => {
      const res = await deletePostAction(postId);
      if (res.ok) router.push('/');
      else setMsg(res.error);
    });
  }

  function onReport(e: React.FormEvent) {
    e.preventDefault();
    if (!reason.trim()) return;
    startTransition(async () => {
      const res = await reportAction({ type: 'post', id: postId }, reason.trim());
      setMsg(res.ok ? '신고가 접수되었어요.' : res.error);
      if (res.ok) {
        setMode('menu');
        setReason('');
        setTimeout(() => setOpen(false), 1200);
      }
    });
  }

  function onBlock() {
    if (!confirm('이 작성자를 차단할까요? 작성자의 작품이 더 이상 보이지 않아요.')) return;
    startTransition(async () => {
      const res = await blockAction(authorId);
      if (res.ok) router.push('/');
      else setMsg(res.error);
    });
  }

  return (
    <div className="pm">
      <button
        type="button"
        className="pm-trigger"
        onClick={() => {
          setOpen((o) => !o);
          setMode('menu');
          setMsg('');
        }}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        ⋯
      </button>
      {open ? (
        <div className="pm-pop" role="menu">
          {msg ? <p className="pm-msg">{msg}</p> : null}
          {mode === 'report' ? (
            <form onSubmit={onReport} className="pm-report">
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={500}
                rows={2}
                placeholder="신고 사유"
                aria-label="신고 사유"
              />
              <div className="pm-report-actions">
                <button type="button" onClick={() => setMode('menu')} disabled={pending}>
                  취소
                </button>
                <button type="submit" disabled={pending || !reason.trim()}>
                  {pending ? '접수 중…' : '신고'}
                </button>
              </div>
            </form>
          ) : isOwner ? (
            <>
              <button
                type="button"
                className="pm-item"
                onClick={() => router.push(`/post/${postId}/edit`)}
              >
                작품 수정
              </button>
              <button type="button" className="pm-item pm-danger" onClick={onDelete} disabled={pending}>
                작품 삭제
              </button>
            </>
          ) : (
            <>
              <button type="button" className="pm-item" onClick={() => setMode('report')}>
                신고하기
              </button>
              <button type="button" className="pm-item pm-danger" onClick={onBlock} disabled={pending}>
                작성자 차단
              </button>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}

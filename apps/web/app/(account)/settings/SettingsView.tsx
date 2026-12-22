'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { setRankNotifyAction, deleteAccountAction } from '../actions';
import './settings.css';

const PROVIDER_LABEL: Record<string, string> = {
  email: '이메일',
  google: 'Google',
  apple: 'Apple',
};

export function SettingsView({
  email,
  provider,
  rankNotify,
  isAdmin = false,
}: {
  email: string;
  provider: string | null;
  rankNotify: boolean;
  isAdmin?: boolean;
}) {
  const [notify, setNotify] = useState(rankNotify);
  const [notifyPending, setNotifyPending] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  async function toggleNotify() {
    if (notifyPending) return;
    const prev = notify;
    setNotifyPending(true);
    setNotify(!notify);
    const res = await setRankNotifyAction(!prev);
    if (!res.ok) setNotify(prev);
    setNotifyPending(false);
  }

  function onDelete() {
    setError('');
    startTransition(async () => {
      const res = await deleteAccountAction();
      if (!res.ok) setError(res.error); // 성공 시 redirect 라 여기 안 옴
    });
  }

  return (
    <div className="st">
      <section className="st-group">
        <h2 className="st-group-title">계정</h2>
        <div className="st-row">
          <span className="st-label">이메일</span>
          <span className="st-value">{email || '—'}</span>
        </div>
        <div className="st-row">
          <span className="st-label">연결된 로그인</span>
          <span className="st-value">{provider ? (PROVIDER_LABEL[provider] ?? provider) : '—'}</span>
        </div>
        <Link href="/settings/profile" className="st-row st-link">
          <span className="st-label">프로필 편집</span>
          <span className="st-chevron">›</span>
        </Link>
        <Link href="/settings/blocked" className="st-row st-link">
          <span className="st-label">차단 목록</span>
          <span className="st-chevron">›</span>
        </Link>
        {isAdmin ? (
          <Link href="/admin" className="st-row st-link">
            <span className="st-label">관리자 콘솔</span>
            <span className="st-chevron">›</span>
          </Link>
        ) : null}
      </section>

      <section className="st-group">
        <h2 className="st-group-title">알림</h2>
        <button
          type="button"
          className="st-row st-toggle-row"
          onClick={toggleNotify}
          disabled={notifyPending}
        >
          <span className="st-label">랭킹 알림 받기</span>
          <span className={`st-switch${notify ? ' st-switch-on' : ''}`} aria-hidden>
            <span className="st-switch-knob" />
          </span>
        </button>
        <p className="st-hint">내 작품이 오늘의 랭킹에 오르면 알려드려요.</p>
      </section>

      <section className="st-group">
        <h2 className="st-group-title">약관</h2>
        <Link href="/terms" className="st-row st-link">
          <span className="st-label">이용약관</span>
          <span className="st-chevron">›</span>
        </Link>
        <Link href="/privacy" className="st-row st-link">
          <span className="st-label">개인정보 처리방침</span>
          <span className="st-chevron">›</span>
        </Link>
      </section>

      <section className="st-group st-danger">
        <h2 className="st-group-title">계정 삭제</h2>
        {!confirmDelete ? (
          <button type="button" className="st-del-btn" onClick={() => setConfirmDelete(true)}>
            계정 삭제
          </button>
        ) : (
          <div className="st-confirm">
            <p className="st-confirm-text">
              정말 삭제할까요? <b>모든 작품·댓글·팔로우가 영구 삭제</b>되며 되돌릴 수 없어요.
            </p>
            {error ? <p className="auth-error">{error}</p> : null}
            <div className="st-confirm-actions">
              <button
                type="button"
                className="st-cancel"
                onClick={() => setConfirmDelete(false)}
                disabled={pending}
              >
                취소
              </button>
              <button type="button" className="st-del-confirm" onClick={onDelete} disabled={pending}>
                {pending ? '삭제 중…' : '영구 삭제'}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

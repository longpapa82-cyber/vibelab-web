'use client';

/**
 * 차단 목록 뷰 — 차단한 메이커 + 해제. 해제 시 확인 후 서버액션 → 낙관적 제거.
 * 앱 BlockedListScreen 계승(해제하면 그 메이커 작품이 다시 보임).
 */
import { useState, useTransition } from 'react';
import Link from 'next/link';
import type { BlockedMaker } from '@vibelab/core/moderationService';
import { EmptyState } from '@/components/EmptyState';
import { unblockAction } from './actions';
import './blocked.css';

function initial(name: string): string {
  return (name.trim()[0] ?? '?').toUpperCase();
}

export function BlockedList({ initial: initialRows }: { initial: BlockedMaker[] }) {
  const [rows, setRows] = useState(initialRows);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [, startTransition] = useTransition();

  function onUnblock(m: BlockedMaker) {
    if (busyId) return;
    const ok = window.confirm(
      `${m.nickname}님의 차단을 해제할까요? 이 메이커의 작품이 다시 보여요.`,
    );
    if (!ok) return;
    setError('');
    setBusyId(m.id);
    startTransition(async () => {
      const res = await unblockAction(m.id);
      if (res.ok) {
        setRows((prev) => prev.filter((r) => r.id !== m.id)); // 낙관적 제거
      } else {
        setError(res.error);
      }
      setBusyId(null);
    });
  }

  if (rows.length === 0) {
    return (
      <EmptyState
        icon="🛡"
        text="차단한 메이커가 없어요."
        ctaLabel="작품 탐색하기"
        ctaHref="/explore"
      />
    );
  }

  return (
    <>
      {error ? <p className="auth-error">{error}</p> : null}
      <ul className="bl-list">
        {rows.map((m) => (
          <li key={m.id} className="bl-row">
            <Link href={`/u/${m.id}`} className="bl-maker">
              <span className="bl-avatar" aria-hidden>
                {m.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={m.avatarUrl} alt="" width={40} height={40} />
                ) : (
                  initial(m.nickname)
                )}
              </span>
              <span className="bl-nick">{m.nickname}</span>
            </Link>
            <button
              type="button"
              className="bl-unblock"
              onClick={() => onUnblock(m)}
              disabled={busyId === m.id}
            >
              {busyId === m.id ? '해제 중…' : '차단 해제'}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

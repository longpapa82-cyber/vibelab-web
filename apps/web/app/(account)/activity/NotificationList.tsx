'use client';

/**
 * 알림 목록 — 상대시각(클라), kind별 아이콘. 마운트 시 전체 읽음 처리.
 */
import { useEffect } from 'react';
import Link from 'next/link';
import type { Notification } from '@vibelab/core/notificationService';
import { useAgo } from '@/lib/usePostDisplay';
import { EmptyState } from '@/components/EmptyState';
import { markAllReadAction } from './actions';
import './activity.css';

function initial(name: string): string {
  return (name.trim()[0] ?? '?').toUpperCase();
}

const KIND_ICON: Record<Notification['kind'], string> = {
  like: '♥',
  comment: '💬',
  follow: '+',
  ranking: '🏆',
};

function Row({ n }: { n: Notification }) {
  const ago = useAgo(n.createdAt);
  const body = (
    <div className={`nt${n.read ? '' : ' nt-unread'}`}>
      <span className="nt-avatar" aria-hidden>
        {n.userImg ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={n.userImg} alt="" width={40} height={40} />
        ) : (
          <span className={`nt-kind nt-kind-${n.kind}`}>{KIND_ICON[n.kind]}</span>
        )}
      </span>
      <div className="nt-body">
        <p className="nt-text">
          <b>{n.user}</b>
          {n.text}
        </p>
        <span className="nt-ago" suppressHydrationWarning>
          {ago}
        </span>
      </div>
      {!n.read ? <span className="nt-dot" aria-label="안 읽음" /> : null}
    </div>
  );
  return n.postId ? (
    <Link href={`/post/${n.postId}`} className="nt-link">
      {body}
    </Link>
  ) : (
    body
  );
}

export function NotificationList({ notifications }: { notifications: Notification[] }) {
  useEffect(() => {
    // 진입 시 전체 읽음(뱃지 해소). 실패는 무시.
    markAllReadAction().catch(() => {});
  }, []);

  if (notifications.length === 0) {
    return (
      <EmptyState
        icon="🔔"
        text="아직 활동 알림이 없어요. 작품을 올리면 좋아요·댓글·팔로우 소식이 여기 모여요."
        ctaLabel="작품 올리기"
        ctaHref="/submit"
      />
    );
  }
  return (
    <ul className="nt-list">
      {notifications.map((n) => (
        <li key={n.id}>
          <Row n={n} />
        </li>
      ))}
    </ul>
  );
}

/**
 * 활동/알림 — 좋아요·댓글·팔로우·랭킹 알림. 로그인 필수. 진입 시 전체 읽음 처리.
 */
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { listNotifications } from '@vibelab/core/notificationService';
import { NotificationList } from './NotificationList';

export const metadata: Metadata = { title: '활동 — VibeLab', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function ActivityPage() {
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect('/login?next=/activity');

  const notifications = await listNotifications(db);

  return (
    <main style={{ maxWidth: 640, margin: '0 auto', padding: 'var(--space-gutter)' }}>
      <p className="page-kicker">ACTIVITY</p>
      <h1 className="page-heading">활동</h1>
      <NotificationList notifications={notifications} />
    </main>
  );
}

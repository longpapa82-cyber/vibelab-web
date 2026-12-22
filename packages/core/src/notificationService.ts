/**
 * @vibelab/core — 알림 읽기 서비스 (client 주입형). 앱 notification.ts 계승.
 * 좋아요·댓글·팔로우·랭킹 알림. 푸시는 웹 미지원(폴링으로 대체).
 */
import type { SupabaseClient } from '@supabase/supabase-js';

const PAGE = 50;

export type NotifKind = 'like' | 'comment' | 'follow' | 'ranking';

export interface Notification {
  id: string;
  kind: NotifKind;
  user: string; // actor nickname (ranking 은 'VibeLab')
  userImg: string;
  text: string;
  postId: string | null;
  read: boolean;
  createdAt: string;
}

interface RawNotif {
  id: string;
  kind: NotifKind;
  post_id: string | null;
  read_at: string | null;
  created_at: string;
  actor: { nickname: string; avatar_url: string | null } | null;
  post: { title: string; thumbnail_url: string | null } | null;
}

// kind별 알림 문구(앱 textOf 계승).
function textOf(kind: NotifKind, postTitle: string | null): string {
  const t = postTitle ? `"${postTitle}"` : '작품';
  switch (kind) {
    case 'like':
      return `님이 ${t}에 좋아요를 남겼어요`;
    case 'comment':
      return `님이 ${t}에 댓글을 남겼어요`;
    case 'follow':
      return `님이 회원님을 팔로우해요`;
    case 'ranking':
      return `${t}이 오늘의 랭킹에 올랐어요`;
  }
}

function toNotification(n: RawNotif): Notification {
  const isRanking = n.kind === 'ranking';
  return {
    id: n.id,
    kind: n.kind,
    user: isRanking ? 'VibeLab' : (n.actor?.nickname ?? '(알 수 없음)'),
    userImg: isRanking ? '' : (n.actor?.avatar_url ?? ''),
    text: textOf(n.kind, n.post?.title ?? null),
    postId: n.post_id,
    read: n.read_at !== null,
    createdAt: n.created_at,
  };
}

/** 내 알림 목록(최신순). recipient_id=본인 RLS. */
export async function listNotifications(db: SupabaseClient): Promise<Notification[]> {
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return [];
  const { data, error } = await db
    .from('notifications')
    .select(
      `id, kind, post_id, read_at, created_at,
       actor:profiles!notifications_actor_id_fkey ( nickname, avatar_url ),
       post:posts!notifications_post_id_fkey ( title, thumbnail_url )`,
    )
    .eq('recipient_id', user.id)
    .order('created_at', { ascending: false })
    .limit(PAGE);
  if (error) throw error;
  return ((data ?? []) as unknown as RawNotif[]).map(toNotification);
}

/** 안읽은 알림 수(뱃지용). */
export async function unreadCount(db: SupabaseClient): Promise<number> {
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return 0;
  const { count, error } = await db
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('recipient_id', user.id)
    .is('read_at', null);
  if (error) throw error;
  return count ?? 0;
}

/** 전체 읽음 처리(활동 탭 진입 시). */
export async function markAllRead(db: SupabaseClient): Promise<void> {
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return;
  const { error } = await db
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('recipient_id', user.id)
    .is('read_at', null);
  if (error) throw error;
}

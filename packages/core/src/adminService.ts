/**
 * @vibelab/core — 관리자 서비스 (client 주입형). admin-api Edge + 모더레이션 테이블.
 * ⚠️ UI 게이트는 표면. 실제 권한은 DB RLS(is_admin()) + admin-api 의 is_admin 가드.
 */
import type { SupabaseClient } from '@supabase/supabase-js';

export interface UsageStats {
  total_users: number;
  today_signups: number;
  week_signups: number;
  dau: number;
  wau: number;
  daily_signups: { d: string; n: number }[];
}
export interface ErrorStats {
  today: number;
  week: number;
  unresolved: number;
  by_source: Record<string, number>;
}
export interface ErrorLog {
  id: string;
  source: string;
  level: string;
  message: string;
  is_resolved: boolean;
  created_at: string;
}
export interface AdminUser {
  id: string;
  nickname: string;
  email: string;
  is_admin: boolean;
  created_at: string;
  last_seen_at: string | null;
  post_count: number;
  comment_count: number;
}
export interface AdminReport {
  id: string;
  reporter_id: string;
  target_type: 'post' | 'comment' | 'user';
  target_id: string;
  reason: string;
  status: string;
  created_at: string;
}

/** 내가 관리자인지 — admin-api usage_stats 호출로 판별(403=비관리자). */
export async function isAdmin(db: SupabaseClient): Promise<boolean> {
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return false;
  const { error } = await db.functions.invoke('admin-api', { body: { action: 'usage_stats' } });
  return !error;
}

async function adminApi<T>(db: SupabaseClient, action: string, payload?: unknown): Promise<T> {
  const { data, error } = await db.functions.invoke('admin-api', {
    body: { action, ...(payload ? { payload } : {}) },
  });
  if (error) throw new Error('관리자 권한이 필요하거나 요청에 실패했어요.');
  return (data?.data ?? data) as T;
}

export const admin = {
  usageStats: (db: SupabaseClient) => adminApi<UsageStats>(db, 'usage_stats'),
  errorStats: (db: SupabaseClient) => adminApi<ErrorStats>(db, 'error_stats'),
  async users(db: SupabaseClient, search = '', limit = 30, offset = 0) {
    return adminApi<{ rows: AdminUser[]; total: number }>(db, 'users', { search, limit, offset });
  },
  async errorLogs(db: SupabaseClient, resolved = false) {
    return adminApi<{ rows: ErrorLog[] }>(db, 'error_logs', { is_resolved: resolved });
  },
  async resolveError(db: SupabaseClient, id: string) {
    return adminApi<{ ok: boolean }>(db, 'error_resolve', { id });
  },
};

// ── 모더레이션(신고·댓글 관리) — 테이블 직접(RLS 관리자 허용) ──

/** 신고 목록(pending|processed). 앱 moderation.listReports 계승. */
export async function listReports(
  db: SupabaseClient,
  scope: 'pending' | 'processed' = 'pending',
): Promise<AdminReport[]> {
  const statuses = scope === 'pending' ? ['pending'] : ['reviewed', 'resolved'];
  const { data, error } = await db
    .from('reports')
    .select('id, reporter_id, target_type, target_id, reason, status, created_at')
    .in('status', statuses)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data ?? []) as AdminReport[];
}

/** 신고 기각(status=reviewed). */
export async function dismissReport(db: SupabaseClient, id: string): Promise<void> {
  const { error } = await db.from('reports').update({ status: 'reviewed' }).eq('id', id);
  if (error) throw error;
}

/** 신고 처리(대상 숨김 + status=resolved). */
export async function resolveReport(
  db: SupabaseClient,
  report: { id: string; target_type: 'post' | 'comment' | 'user'; target_id: string },
): Promise<void> {
  // 대상 콘텐츠 숨김(post/comment). user 는 status 만 갱신(차단은 유저 개별).
  // 보안(B1-M01): posts/comments 의 status 직접 UPDATE 는 컬럼 권한 회수(최소권한)로 막혀 있다.
  //   관리자 전용 SECURITY DEFINER RPC(is_admin 가드, 20261205000018)를 호출해야 모더레이션이 동작한다.
  if (report.target_type === 'post') {
    const { error } = await db.rpc('admin_set_post_status', { p_id: report.target_id, p_status: 'hidden' });
    if (error) throw error;
  } else if (report.target_type === 'comment') {
    const { error } = await db.rpc('admin_set_comment_status', { p_id: report.target_id, p_status: 'hidden' });
    if (error) throw error;
  }
  const { error } = await db.from('reports').update({ status: 'resolved' }).eq('id', report.id);
  if (error) throw error;
}

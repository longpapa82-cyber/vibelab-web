/**
 * 관리자 콘솔 — 현황·신고·에러·유저. is_admin RLS 최종 강제(admin-api 403 시 접근 차단).
 */
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { isAdmin, admin, listReports } from '@vibelab/core/adminService';
import { AdminConsole } from './AdminConsole';

export const metadata: Metadata = { title: '관리자 — VibeLab', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect('/login?next=/admin');

  // is_admin 게이트 — admin-api 403 이면 비관리자
  if (!(await isAdmin(db))) redirect('/');

  // 대시보드 데이터 병렬 로드(실패해도 콘솔은 뜨도록 안전 처리)
  const [usage, errors, reports] = await Promise.all([
    admin.usageStats(db).catch(() => null),
    admin.errorStats(db).catch(() => null),
    listReports(db, 'pending').catch(() => []),
  ]);

  return (
    <main style={{ maxWidth: 960, margin: '0 auto', padding: 'var(--space-gutter)' }}>
      <h1 className="page-heading">관리자 콘솔</h1>
      <AdminConsole usage={usage} errors={errors} reports={reports} />
    </main>
  );
}

'use server';

/**
 * 관리자 서버 액션 — 신고 처리·에러 해결. is_admin 은 admin-api/RLS 가 최종 강제.
 */
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { dismissReport, resolveReport, admin, isAdmin } from '@vibelab/core/adminService';
import type { SupabaseClient } from '@supabase/supabase-js';

type Result = { ok: true } | { ok: false; error: string };

function msg(e: unknown, fallback: string): string {
  return e instanceof Error ? e.message : fallback;
}

/** 관리자 액션 공통 가드 — getUser + isAdmin(심층방어, RLS 가 최종). */
async function requireAdmin(): Promise<{ db: SupabaseClient } | { error: string }> {
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return { error: '로그인이 필요해요.' };
  if (!(await isAdmin(db).catch(() => false))) return { error: '관리자 권한이 필요해요.' };
  return { db };
}

export async function dismissReportAction(id: string): Promise<Result> {
  try {
    const g = await requireAdmin();
    if ('error' in g) return { ok: false, error: g.error };
    await dismissReport(g.db, id);
    revalidatePath('/admin');
    return { ok: true };
  } catch (e) {
    return { ok: false, error: msg(e, '처리에 실패했어요.') };
  }
}

export async function resolveReportAction(report: {
  id: string;
  target_type: 'post' | 'comment' | 'user';
  target_id: string;
}): Promise<Result> {
  try {
    const g = await requireAdmin();
    if ('error' in g) return { ok: false, error: g.error };
    await resolveReport(g.db, report);
    revalidatePath('/admin');
    return { ok: true };
  } catch (e) {
    return { ok: false, error: msg(e, '처리에 실패했어요.') };
  }
}

export async function resolveErrorAction(id: string): Promise<Result> {
  try {
    const g = await requireAdmin();
    if ('error' in g) return { ok: false, error: g.error };
    await admin.resolveError(g.db, id);
    revalidatePath('/admin');
    return { ok: true };
  } catch (e) {
    return { ok: false, error: msg(e, '처리에 실패했어요.') };
  }
}

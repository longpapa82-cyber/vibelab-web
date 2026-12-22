'use server';

/**
 * 차단 해제 서버 액션. 해제 후 피드·탐색 등 그 사용자 콘텐츠가 다시 보이도록 revalidate.
 * (앱의 invalidateBlockViews 와 동일 목적 — 차단 필터가 걸린 목록 캐시 무효화)
 */
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { unblock } from '@vibelab/core/moderationService';

type Result = { ok: true } | { ok: false; error: string };

export async function unblockAction(blockedId: string): Promise<Result> {
  try {
    const db = await createClient();
    const {
      data: { user },
    } = await db.auth.getUser();
    if (!user) return { ok: false, error: '로그인이 필요해요.' };

    await unblock(db, blockedId);

    // 차단 해제 → 그 메이커 콘텐츠가 다시 노출되도록 영향받는 경로 재검증
    revalidatePath('/settings/blocked');
    revalidatePath('/');
    revalidatePath('/explore');
    revalidatePath(`/u/${blockedId}`);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : '해제에 실패했어요.' };
  }
}

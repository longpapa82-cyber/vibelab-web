'use server';

/**
 * 계정 영역 서버 액션 — 프로필 수정·랭킹알림·계정삭제. getUser 가드 + core.
 */
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { updateProfile, setRankNotify, deleteAccount } from '@vibelab/core/profileService';

type Result = { ok: true } | { ok: false; error: string };

function errMsg(e: unknown, fallback: string): string {
  return e instanceof Error ? e.message : fallback;
}

export async function updateProfileAction(input: {
  nickname: string;
  bio: string;
  avatarUrl?: string | null;
}): Promise<Result> {
  try {
    const db = await createClient();
    const {
      data: { user },
    } = await db.auth.getUser();
    if (!user) return { ok: false, error: '로그인이 필요해요.' };
    await updateProfile(db, input);
    revalidatePath(`/u/${user.id}`);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: errMsg(e, '프로필 수정에 실패했어요.') };
  }
}

export async function setRankNotifyAction(on: boolean): Promise<Result> {
  try {
    const db = await createClient();
    const {
      data: { user },
    } = await db.auth.getUser();
    if (!user) return { ok: false, error: '로그인이 필요해요.' };
    await setRankNotify(db, on);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: errMsg(e, '설정 저장에 실패했어요.') };
  }
}

export async function deleteAccountAction(): Promise<Result> {
  try {
    const db = await createClient();
    const {
      data: { user },
    } = await db.auth.getUser();
    if (!user) return { ok: false, error: '로그인이 필요해요.' };
    await deleteAccount(db);
    await db.auth.signOut({ scope: 'local' }); // 쿠키 정리
  } catch (e) {
    return { ok: false, error: errMsg(e, '계정 삭제에 실패했어요.') };
  }
  revalidatePath('/', 'layout');
  redirect('/');
}

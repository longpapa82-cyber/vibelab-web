'use server';

import { createClient } from '@/lib/supabase/server';
import { markAllRead } from '@vibelab/core/notificationService';

/** 알림 전체 읽음 처리(활동 탭 진입 시 호출). */
export async function markAllReadAction(): Promise<void> {
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return;
  await markAllRead(db);
}

'use server';

/**
 * 썸네일 업로드 서버액션 — 클라에서 Canvas 리사이즈한 blob 을 FormData 로 받아 Storage 업로드.
 * magic-byte 등 검증은 core uploadThumbnail 이 수행. getUser 가드.
 */
import { createClient } from '@/lib/supabase/server';
import { uploadThumbnail } from '@vibelab/core/uploadService';

type Result = { ok: true; url: string } | { ok: false; error: string };

export async function uploadThumbnailAction(formData: FormData): Promise<Result> {
  try {
    const file = formData.get('file');
    if (!(file instanceof File)) return { ok: false, error: '이미지가 없어요.' };
    const db = await createClient();
    const {
      data: { user },
    } = await db.auth.getUser();
    if (!user) return { ok: false, error: '로그인이 필요해요.' };
    // File 은 Blob 이므로 그대로 전달(core 가 byteLength·magic-byte 검증)
    const { url } = await uploadThumbnail(db, file);
    return { ok: true, url };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : '이미지 업로드에 실패했어요.' };
  }
}

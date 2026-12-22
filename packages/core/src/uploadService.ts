/**
 * @vibelab/core — 이미지 업로드 (client 주입형). 앱 upload.ts 보안검증 재사용.
 * pick(네이티브)만 웹 Canvas(apps/web/lib/imageResize)로 교체. 여기선 blob→Storage.
 */
import type { SupabaseClient } from '@supabase/supabase-js';

const BUCKET = 'thumbnails';
const MAX_BYTES = 8 * 1024 * 1024;
type AllowedMime = 'image/jpeg' | 'image/png' | 'image/webp';

/**
 * magic-byte sniff — 앱 upload.ts:55 verbatim. 선언 MIME 아닌 실체 검사(polyglot 위장 차단).
 */
function sniffImageMime(buf: ArrayBuffer): AllowedMime | null {
  const b = new Uint8Array(buf.slice(0, 16));
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  if (
    b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
    b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50
  ) {
    return 'image/webp';
  }
  return null;
}

function extFor(m: AllowedMime): string {
  return m === 'image/png' ? 'png' : m === 'image/webp' ? 'webp' : 'jpg';
}

/** Canvas 리사이즈 결과 blob → Storage 업로드. 앱 upload() 보안검증 계승. */
export async function uploadThumbnail(
  db: SupabaseClient,
  blob: Blob,
): Promise<{ url: string; path: string }> {
  const {
    data: { user },
    error: authErr,
  } = await db.auth.getUser();
  if (authErr || !user) throw new Error('로그인이 필요해요');

  if (blob.size > MAX_BYTES) {
    throw new Error(`${Math.round(MAX_BYTES / 1048576)}MB 이하 이미지만 올릴 수 있어요`);
  }
  const arrayBuffer = await blob.arrayBuffer();
  if (arrayBuffer.byteLength > MAX_BYTES) throw new Error('이미지가 너무 커요');

  const sniffed = sniffImageMime(arrayBuffer); // magic-byte 최종 방어
  if (!sniffed) throw new Error('지원하지 않는 이미지 형식이에요');

  const path = `${user.id}/${crypto.randomUUID()}.${extFor(sniffed)}`;
  const { error } = await db.storage
    .from(BUCKET)
    .upload(path, arrayBuffer, { contentType: sniffed, upsert: false });
  if (error) throw new Error('이미지 업로드에 실패했어요. 다시 시도해주세요'); // Supabase 세부 숨김

  const { data } = db.storage.from(BUCKET).getPublicUrl(path);
  return { url: data.publicUrl, path };
}

// 썸네일 파일명 패턴 — uploadThumbnail 이 생성하는 형식(uuid.ext)만 허용.
const THUMB_FILE = /^[0-9a-f-]{36}\.(jpg|png|webp)$/;

/**
 * 썸네일 URL 이 '본인 소유'의 정상 썸네일인지 검증(IDOR 방어, 보안 리뷰 반영).
 * 공개 URL prefix 일치 + 경로가 `{ownerId}/` 로 시작 + 파일명이 uuid.ext 패턴.
 * 폼 우회로 임의 URL(타인 썸네일·외부 추적 URL)을 DB 저장/삭제하지 못하게 한다.
 * RLS(foldername[1]=auth.uid, cardinality=1)가 최종 방어, 이건 심층 방어 1차.
 */
export function isOwnedThumbnailUrl(
  db: SupabaseClient,
  url: string | null | undefined,
  ownerId: string,
): url is string {
  if (!url) return false;
  const { data } = db.storage.from(BUCKET).getPublicUrl(`${ownerId}/`);
  const prefix = data.publicUrl; // .../thumbnails/{ownerId}/
  if (!url.startsWith(prefix)) return false;
  const file = url.slice(prefix.length);
  return THUMB_FILE.test(file); // 하위폴더(/) 없고 uuid.ext 만
}

/**
 * 업로드된 썸네일 정리(고아 파일). 본인 소유 썸네일만 삭제(IDOR 방어).
 * 실패는 비치명적 — 조용히 무시. 앱 removeByUrl 계승 + 소유 검증.
 */
export async function removeByUrl(db: SupabaseClient, url: string | null): Promise<void> {
  if (!url) return;
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return;
  // 본인 소유 썸네일만 삭제(RLS 가 최종 방어지만 서버측 1차 차단).
  if (!isOwnedThumbnailUrl(db, url, user.id)) return;
  const marker = `/storage/v1/object/public/${BUCKET}/`;
  const i = url.indexOf(marker);
  if (i < 0) return;
  const path = url.slice(i + marker.length);
  try {
    await db.storage.from(BUCKET).remove([path]);
  } catch {
    /* 비치명 — 고아 정리 실패는 무시 */
  }
}

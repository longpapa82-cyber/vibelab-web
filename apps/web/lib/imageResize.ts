'use client';

/**
 * 이미지 리사이즈 — 앱 ImageManipulator(1600px, JPEG 0.8) 대응, Canvas 로.
 * ⚠️ OOM 방어: file.size 는 디코드 '전' 가드(완전). 메가픽셀은 디코드 '후' 확인이라 완전 차단은
 *   아니므로(브라우저가 디코드 전 치수 미제공), file.size 8MB 하에서 OOM 불가능한 보수적 상한 사용.
 */
const MAX_FILE_BYTES = 8 * 1024 * 1024;
const MAX_MEGAPIXELS = 25; // 8MB 압축 이미지 최악 디코드가 OOM 안 나는 보수적 상한(검증 HIGH)
// 서버액션 bodySizeLimit(4MB) + 멀티파트 오버헤드 아래로 결과 전송 보장(H-03). 보수적 2.8MB.
const MAX_RESULT_BYTES = 2.8 * 1024 * 1024;

/** canvas → JPEG blob (주어진 품질). */
function canvasToJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('이미지 변환 실패'))),
      'image/jpeg',
      quality,
    ),
  );
}

export async function resizeToBlob(file: File, maxW = 1600): Promise<Blob> {
  // 디코드 전 가드 — 디스크상 작아도 거대 해상도면 디코드 시 OOM(웹 신규 노출).
  if (file.size > MAX_FILE_BYTES) throw new Error('8MB 이하 이미지만 올릴 수 있어요');

  const bitmap = await createImageBitmap(file); // HEIC 는 디코드 실패 → catch 에서 안내
  try {
    if ((bitmap.width * bitmap.height) / 1_000_000 > MAX_MEGAPIXELS) {
      throw new Error('이미지 해상도가 너무 커요');
    }
    const scale = Math.min(1, maxW / bitmap.width);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('이미지 변환 실패');
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    // 결과가 전송 한도를 넘으면 품질을 단계적으로 낮춰 재압축(H-03: 서버 1MB/4MB 한도 충돌 방지).
    for (const quality of [0.8, 0.65, 0.5, 0.4]) {
      const blob = await canvasToJpeg(canvas, quality);
      if (blob.size <= MAX_RESULT_BYTES) return blob;
    }
    // 최저 품질로도 한도 초과 → 명확히 거절(서버에서 조용히 실패하는 것보다 나음).
    throw new Error('이미지 용량이 너무 커요. 더 작은 이미지를 올려주세요.');
  } finally {
    bitmap.close();
  }
}

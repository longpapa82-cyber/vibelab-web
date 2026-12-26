/**
 * 디바이스/플랫폼 감지 — 공유 링크 스마트 라우팅용.
 *
 * 공유 URL은 1개(vibelab.link/post/{id})지만, 열리는 쪽에서 User-Agent를 보고
 * 올바른 목적지(App Store / Play Store / 웹)로 유도하기 위한 판별 유틸.
 *
 * 클라이언트 전용(navigator 접근). SSR에서는 'unknown'을 반환하도록 가드.
 */

export type Platform = 'ios' | 'android' | 'desktop' | 'unknown';

/**
 * 현재 방문자의 플랫폼을 판별한다.
 *
 * iPad 함정 처리: iPadOS 13+ Safari는 기본적으로 데스크톱 Mac User-Agent를
 * 전송한다. 따라서 UA에 'iPad'가 없어도, Mac UA + 멀티터치(maxTouchPoints > 1)면
 * 실제로는 iPad이므로 'ios'로 분류한다.
 */
export function detectPlatform(): Platform {
  if (typeof navigator === 'undefined') return 'unknown';

  const ua = navigator.userAgent || '';

  // Android 먼저 — UA에 'Android' 명시(위장 거의 없음)
  if (/android/i.test(ua)) return 'android';

  // 명시적 iOS 기기
  if (/iphone|ipod/i.test(ua)) return 'ios';
  if (/ipad/i.test(ua)) return 'ios';

  // iPadOS 13+ 위장: Mac UA인데 터치 가능 → 실제론 iPad
  const isMacUA = /macintosh|mac os x/i.test(ua);
  const isTouchMac = isMacUA && typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 1;
  if (isTouchMac) return 'ios';

  return 'desktop';
}

/** iOS 또는 Android (= 네이티브 앱 유도 대상) 여부 */
export function isMobilePlatform(p: Platform): boolean {
  return p === 'ios' || p === 'android';
}

/**
 * 내부 경로만 허용하는 next 파라미터 가드(오픈 리다이렉트 방지).
 * 클라이언트에서 window.location.origin 기준으로 origin 동일성까지 검증.
 * route.ts(서버)·ConsentForm·로그인에서 공유(L-08).
 */
export function safeNext(raw: string | null | undefined, fallback = '/'): string {
  // 입력 가드 — 내부 절대경로만(// 프로토콜상대·백슬래시·경로조작 토큰 차단)
  if (
    !raw ||
    !raw.startsWith('/') ||
    raw.startsWith('//') ||
    raw.includes('\\') ||
    raw.includes('/../') ||
    raw.includes('/./')
  ) {
    return fallback;
  }
  try {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost';
    const u = new URL(raw, origin);
    if (typeof window !== 'undefined' && u.origin !== window.location.origin) return fallback;
    // 출력 재검증 — URL 정규화가 // 를 복원하거나 백슬래시를 남길 수 있어 결과도 가드(오픈 리다이렉트 방어).
    const out = u.pathname + u.search;
    if (!out.startsWith('/') || out.startsWith('//') || out.includes('\\')) return fallback;
    return out;
  } catch {
    return fallback;
  }
}

/**
 * @vibelab/core — SEO 유틸 (기존 scripts/generate-post-pages.mjs 포팅).
 * HTML 이스케이프(esc)는 Next generateMetadata/JSX 가 자동 처리하므로 미포함.
 * JSON-LD 는 dangerouslySetInnerHTML 경로라 safeJsonLd 필수.
 */

/** og:description 160자 정리(과도 길면 잘림). */
export function clip(s: unknown, n = 160): string {
  const t = String(s ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
}

/**
 * href/src/og:image URL 은 http(s) 스킴만 허용(javascript:, data: 차단).
 * UGC(link_url·thumbnail_url)는 신뢰 불가 — 파싱 실패/비http 는 null 폴백.
 */
export function safeUrl(raw: unknown): string | null {
  try {
    const u = new URL(String(raw));
    if (u.protocol === 'http:' || u.protocol === 'https:') return u.href;
  } catch {
    /* 상대경로·잘못된 URL → null */
  }
  return null;
}

/**
 * JSON-LD 를 <script> 에 박을 때 </script> 조기종료·XSS 방어.
 * UGC 에 '<','>','&' 나 U+2028/2029 가 섞이면 스크립트 컨텍스트가 깨짐.
 * ⚠️ U+2028/2029 는 정규식에 "직접 문자" 로 쓰면 TS1161(정규식 미종료) — String.fromCharCode 사용.
 *    (js-u2028-regex-literal-ts1161 교훈)
 */
const U2028 = new RegExp(String.fromCharCode(0x2028), 'g');
const U2029 = new RegExp(String.fromCharCode(0x2029), 'g');

export function safeJsonLd(v: unknown): string {
  return JSON.stringify(v)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(U2028, '\\u2028')
    .replace(U2029, '\\u2029');
}

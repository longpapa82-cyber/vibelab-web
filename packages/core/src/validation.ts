/**
 * @vibelab/core — 입력 정규화(순수 함수). 앱 preview/src/lib/validation.ts 계승.
 */

// 앱 validation.ts LIMITS 계승 — UI maxLength 와 DB CHECK 를 한 곳에서 일치(#23).
export const LIMITS = {
  title: 120,
  description: 2000,
  comment: 1000,
  reason: 500,
  nickname: 20,
  bio: 160,
  tag: 24, // 태그 1개 최대 길이
  tagCount: 6, // 태그 최대 개수
} as const;

/**
 * 태그 정규화: trim → 빈값 제거 → 소문자 → 중복 제거 → 개수·길이 제한.
 * NULL/비문자 원소도 안전하게 걸러냄(외부 데이터 방어).
 */
export function normalizeTags(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const t = item.trim().toLowerCase().slice(0, LIMITS.tag);
    if (!t || seen.has(t)) continue;
    seen.add(t);
    out.push(t);
    if (out.length >= LIMITS.tagCount) break;
  }
  return out;
}

/** 공백 구분 태그 입력 문자열 → 정규화 배열 */
export function parseTags(input: string): string[] {
  return normalizeTags(input.split(/\s+/));
}

// UUID v1–v5 형식 검증(M-11). 동적 경로 [id] 를 UUID 컬럼 쿼리에 넘기기 전 가드 →
// 비 UUID 는 notFound() 로 처리해 "DB 오류" 대신 정상 404("주소가 올바르지 않음")가 되게 함.
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_RE.test(value);
}

/** http(s) URL 검증 — 프로토콜 없으면 https 부여, 유효하지 않으면 null */
export function normalizeUrl(input: string): string | null {
  const t = input.trim();
  if (!t) return null;
  const withProto = /^https?:\/\//i.test(t) ? t : `https://${t}`;
  try {
    const u = new URL(withProto);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    if (!u.hostname || !u.hostname.includes('.')) return null;
    return u.toString();
  } catch {
    return null;
  }
}

/**
 * 가입 폼 클라이언트 검증 — 서버(Edge verify-email-code)가 최종 방어이고, 이건 1차 UX 방어.
 * 앱 LIMITS 계승: nickname ≤ 20. 이메일은 형식만, 비번은 Supabase Auth 기본(최소 6자)에 맞춤.
 */

export const SIGNUP_LIMITS = {
  nickname: 20,
  passwordMin: 6, // Supabase Auth 기본 최소 길이
} as const;

export function isValidEmail(email: string): boolean {
  // 과도하게 엄격한 정규식은 유효 이메일을 막음 — 형식 1차 확인만(서버가 실제 검증).
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isValidNickname(nickname: string): boolean {
  const n = nickname.trim();
  return n.length >= 1 && n.length <= SIGNUP_LIMITS.nickname;
}

/**
 * 비밀번호 검증 — 정책: 최소 6자(2026-12-22 결정).
 * Supabase Auth 기본값과 일치하고 앱과 동일. 바이브코딩 커뮤니티(캐주얼) 특성상
 * 조합 요구(대/소문자·숫자)는 가입 이탈을 키워 역효과 → 길이 최소만 강제.
 *
 * @returns null(통과) 또는 한국어 에러 메시지(실패)
 */
export function validatePassword(password: string): string | null {
  if (password.length < SIGNUP_LIMITS.passwordMin) {
    return `비밀번호는 최소 ${SIGNUP_LIMITS.passwordMin}자 이상이어야 해요.`;
  }
  return null;
}

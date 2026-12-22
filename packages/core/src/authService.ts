/**
 * @vibelab/core — 인증 서비스 (client 주입형). 앱 preview/src/lib/auth.ts 포팅.
 * Apple/Google 네이티브 시트 제거(웹은 OAuth redirect 별도). Edge Function 재사용.
 */
import type { SupabaseClient, Session } from '@supabase/supabase-js';

export interface Consent {
  terms: boolean;
  privacy: boolean;
  age14: boolean;
  marketing: boolean;
}

/**
 * functions.invoke 는 4xx/5xx 를 FunctionsHttpError 로 던지며, 서버 JSON 본문은
 * error.context(Response)에 들어있다. 거기서 한국어 메시지를 꺼내 표면화.
 * ⚠️ 신뢰경계: Edge body.error 를 그대로 노출 — Edge 가 사용자안전 메시지 유지 전제(앱 공유).
 */
export async function extractFunctionError(error: unknown, fallback: string): Promise<Error> {
  const ctx = (error as { context?: Response })?.context;
  if (ctx && typeof ctx.json === 'function') {
    try {
      const body = await ctx.json();
      if (body?.error) return new Error(String(body.error));
    } catch {
      /* 본문 없음/파싱 실패 → fallback */
    }
  }
  return new Error(fallback);
}

/** [1단계] OTP 발송 — send-otp Edge(signup 모드). 이미 가입된 이메일은 409 EMAIL_EXISTS. */
export async function sendSignupOtp(db: SupabaseClient, email: string): Promise<void> {
  const { data, error } = await db.functions.invoke('send-otp', {
    body: { email, mode: 'signup' },
  });
  if (error) throw await extractFunctionError(error, '인증코드 발송에 실패했어요.');
  if (data?.error) throw new Error(data.error);
}

/**
 * [2단계] 코드 검증 + 계정생성 + 로그인 — verify-email-code Edge → signInWithPassword.
 * createUser 직후 auth 쓰기 전파 지연으로 signIn 이 간헐 실패 → 짧게 재시도(앱 계승).
 */
export async function verifySignupOtp(
  db: SupabaseClient,
  email: string,
  code: string,
  password: string,
  nickname: string,
  consent?: Consent,
): Promise<Session | null> {
  const { data, error } = await db.functions.invoke('verify-email-code', {
    body: { email, code, password, nickname, ...(consent ?? {}) },
  });
  if (error) throw await extractFunctionError(error, '인증에 실패했어요.');
  if (data?.error) throw new Error(data.error);

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await signIn(db, email, password);
    } catch (e) {
      if (attempt === 2) throw e;
      await new Promise((r) => setTimeout(r, 600));
    }
  }
  return null;
}

/** 이메일+비번 로그인. */
export async function signIn(
  db: SupabaseClient,
  email: string,
  password: string,
): Promise<Session | null> {
  const { data, error } = await db.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data.session;
}

/**
 * 동의 조회 — my_consent_status RPC. 필수 3종(약관·개인정보·14세) 모두여야 통과.
 * ⚠️ fail-closed(앱 S02): 조회 실패 시 throw — "동의 완료"로 처리 금지(PIPA 우회 방지).
 *    호출부(미들웨어/게이트)가 재시도 대기·게이트로 처리.
 */
export async function needsConsent(db: SupabaseClient): Promise<boolean> {
  const { data, error } = await db.rpc('my_consent_status');
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) return true; // 프로필 행 없음(비정상) → 동의 필요
  return !(row.terms && row.privacy && row.age14);
}

/** 소셜 신규 동의 저장 — save-consent Edge(서버 시각 기록, 위변조 불가). */
export async function saveConsent(db: SupabaseClient, consent: Consent): Promise<void> {
  const { data, error } = await db.functions.invoke('save-consent', { body: consent });
  if (error) throw await extractFunctionError(error, '동의 저장에 실패했어요.');
  if (data?.error) throw new Error(data.error);
}

/**
 * 로그아웃 — scope:'local'(앱 보안 #3): auth-server 오류가 공유기기에 세션을 남기지 못하게
 * 로컬 우선 클리어. ⚠️ 반드시 server client 로 호출해야 HttpOnly 쿠키가 만료됨.
 */
export async function signOut(db: SupabaseClient): Promise<void> {
  const { error } = await db.auth.signOut({ scope: 'local' });
  if (error) throw error;
}

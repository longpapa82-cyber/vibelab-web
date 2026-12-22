'use server';

/**
 * 인증 서버 액션 — 민감 호출(비번·OTP 코드)을 서버 경유(§7, NFR-04).
 * CORS 무관 + 비번·코드가 브라우저 네트워크 탭에 안 남음. Next 가 origin 검증(CSRF).
 * ⚠️ catch 핸들러에서 비번·코드 로그 금지(NFR-03).
 */
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import {
  sendSignupOtp,
  verifySignupOtp,
  signIn,
  saveConsent,
  signOut,
  type Consent,
} from '@vibelab/core/authService';

type ActionResult = { ok: true } | { ok: false; error: string };

function errMsg(e: unknown, fallback: string): string {
  return e instanceof Error ? e.message : fallback;
}

export async function sendOtpAction(email: string): Promise<ActionResult> {
  try {
    const db = await createClient();
    await sendSignupOtp(db, email);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: errMsg(e, '인증코드 발송에 실패했어요.') };
  }
}

export async function verifyOtpAction(input: {
  email: string;
  code: string;
  password: string;
  nickname: string;
  consent: Consent;
}): Promise<ActionResult> {
  try {
    const db = await createClient();
    await verifySignupOtp(db, input.email, input.code, input.password, input.nickname, input.consent);
    revalidatePath('/', 'layout'); // 서버 컴포넌트 세션 갱신
    return { ok: true };
  } catch (e) {
    return { ok: false, error: errMsg(e, '인증에 실패했어요.') };
  }
}

export async function loginAction(email: string, password: string): Promise<ActionResult> {
  try {
    const db = await createClient();
    await signIn(db, email, password);
    revalidatePath('/', 'layout');
    return { ok: true };
  } catch (e) {
    // 비번은 절대 로그에 남기지 않음
    return { ok: false, error: errMsg(e, '로그인에 실패했어요. 이메일·비밀번호를 확인해주세요.') };
  }
}

export async function saveConsentAction(consent: Consent): Promise<ActionResult> {
  try {
    const db = await createClient();
    // 서버측 세션 가드(심층방어, 검증 HIGH-2) — Edge 동작과 무관하게 자기완결적으로 안전.
    const {
      data: { user },
    } = await db.auth.getUser();
    if (!user) return { ok: false, error: '로그인이 필요해요.' };
    await saveConsent(db, consent);
    revalidatePath('/', 'layout');
    return { ok: true };
  } catch (e) {
    return { ok: false, error: errMsg(e, '동의 저장에 실패했어요.') };
  }
}

export async function signOutAction(): Promise<void> {
  const db = await createClient();
  await signOut(db); // server client → HttpOnly 쿠키 만료
  revalidatePath('/', 'layout');
  redirect('/');
}

/**
 * OAuth 콜백 — 코드를 쿠키 세션으로 교환(exchangeCodeForSession, PKCE).
 * 보안: 세션 생성은 이 경로만, next 오픈리다이렉트 차단, 소셜 신규는 /consent 게이트.
 */
import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { needsConsent } from '@vibelab/core/authService';

/**
 * 오픈 리다이렉트 방지(검증 CRITICAL-2): //evil·백슬래시(/\evil)·off-site 전부 차단.
 * 브라우저가 \ 를 / 로 정규화하므로 \ 포함도 거부. 최종적으로 origin 동일성 검증.
 */
function safeNext(raw: string, origin: string): string {
  if (
    !raw.startsWith('/') ||
    raw.startsWith('//') ||
    raw.includes('\\') ||
    raw.includes('/../') ||
    raw.includes('/./')
  ) {
    return '/';
  }
  try {
    const u = new URL(raw, origin);
    if (u.origin !== origin) return '/';
    // 출력 재검증 — 정규화가 // 복원·백슬래시 잔존 가능(오픈 리다이렉트 방어)
    const out = u.pathname + u.search;
    if (!out.startsWith('/') || out.startsWith('//') || out.includes('\\')) return '/';
    return out;
  } catch {
    return '/';
  }
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = safeNext(searchParams.get('next') ?? '/', origin);

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // 소셜 신규 동의 게이트 — fail-closed: 미동의 또는 조회실패 모두 /consent 로
      let dest = next;
      try {
        if (await needsConsent(supabase)) {
          dest = `/consent?next=${encodeURIComponent(next)}`;
        }
      } catch {
        dest = `/consent?next=${encodeURIComponent(next)}`;
      }
      return NextResponse.redirect(`${origin}${dest}`);
    }
  }
  return NextResponse.redirect(`${origin}/login?error=oauth`);
}

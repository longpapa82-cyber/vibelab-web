/**
 * 세션 리프레시 미들웨어 — 매 요청마다 getUser() 로 토큰 자동 갱신.
 * (세션 만료 1위 원인 = 미들웨어 누락. @supabase/ssr 공식 패턴.)
 * 쿠키 쓰기는 여기서 전담(Server Component 의 set 실패를 보완).
 */
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

type CookieToSet = { name: string; value: string; options?: CookieOptions };

export async function middleware(request: NextRequest) {
  const response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  // env 미설정 = 프로덕션 오설정 → fail-closed(보안 게이트 무력화 방지, 검증 HIGH-1).
  // 공개 읽기·인증 경로는 env.ts throw 로 이미 막히므로, 여기선 보호경로만 차단.
  if (!url || !key) {
    const path = request.nextUrl.pathname;
    const PUBLIC = ['/', '/explore', '/search', '/post', '/u', '/login', '/signup', '/auth', '/consent', '/health'];
    const isPublic = PUBLIC.some((p) => p === path || path.startsWith(p + '/') || path.startsWith(p + '?'));
    if (isPublic) return response; // 공개 경로는 통과(env.ts 가 서버 렌더 시 처리)
    const errorUrl = request.nextUrl.clone();
    errorUrl.pathname = '/login';
    errorUrl.search = '?error=config';
    return NextResponse.redirect(errorUrl);
  }

  // 비로그인 공개열람 가속 — 세션 쿠키가 하나도 없으면 확실한 비로그인.
  // 공개 읽기 경로면 getUser() 원격 왕복·needsConsent RPC 를 통째로 생략하고 즉시 통과.
  // (로그인 사용자=쿠키 있음은 100% 아래 기존 경로를 타므로 세션 갱신·동의 게이트 그대로.)
  const earlyPath = request.nextUrl.pathname;
  const PUBLIC_READ = ['/', '/explore', '/search', '/post', '/u', '/health'];
  const isPublicRead = PUBLIC_READ.some(
    (p) => p === earlyPath || earlyPath.startsWith(p + '/') || earlyPath.startsWith(p + '?'),
  );
  const hasSessionCookie = request.cookies
    .getAll()
    .some((c) => c.name.startsWith('sb-') && c.name.includes('auth-token'));
  if (isPublicRead && !hasSessionCookie) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list: CookieToSet[]) =>
        list.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        ),
    },
    auth: { detectSessionInUrl: false, flowType: 'pkce' }, // 3-클라 일관성(NFR-02)
  });

  const {
    data: { user },
  } = await supabase.auth.getUser(); // 토큰 검증 + 갱신

  // 전역 동의 게이트(앱 App.tsx Gate 재현, 검증 CRITICAL-1) — 로그인&미동의면 /consent 강제.
  // fail-closed: 조회 실패도 게이트로(미동의 우회 금지, NFR-02/S02).
  const path = request.nextUrl.pathname;
  // /terms·/privacy = 동의에 필요한 약관 본문(H-01: 읽고 판단할 경로 보장).
  // /settings 탈퇴 등 철회 경로는 게이트 유지하되, 동의 화면 자체에 로그아웃 제공.
  const EXEMPT = ['/consent', '/auth', '/login', '/signup', '/terms', '/privacy'];
  // 정확일치 또는 하위경로만 면제(/authoring 같은 미래 경로가 /auth 로 오면제되는 footgun 방지).
  const isExempt = EXEMPT.some((p) => p === path || path.startsWith(p + '/'));
  if (user && !isExempt) {
    try {
      const { needsConsent } = await import('@vibelab/core/authService');
      if (await needsConsent(supabase)) {
        return redirectWithCookies(request, response, '/consent', `?next=${encodeURIComponent(path)}`);
      }
    } catch {
      return redirectWithCookies(request, response, '/consent', '');
    }
  }

  return response;
}

/**
 * 리다이렉트 응답에 getUser 가 갱신한 세션 쿠키를 복사(M-01).
 * 복사 안 하면 갱신 직후 브라우저에 오래된 세션이 남아 재갱신·불일치 유발.
 */
function redirectWithCookies(
  request: NextRequest,
  base: NextResponse,
  pathname: string,
  search: string,
): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = search;
  const redirect = NextResponse.redirect(url);
  base.cookies.getAll().forEach((c) => redirect.cookies.set(c));
  return redirect;
}

export const config = {
  // 정적 자산 + .well-known 제외 — 나머지 모든 경로에서 세션 갱신.
  // .well-known(AASA)은 Apple 이 리다이렉트/가공을 불허하므로 미들웨어를 반드시 우회(직접 200 JSON).
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|\\.well-known|.*\\.(?:svg|png|jpg|jpeg|webp|gif|ico)$).*)',
  ],
};

/**
 * Server 전용 Supabase 클라이언트 — 쿠키 세션.
 * Server Component / Route Handler / Server Action 에서 사용.
 * createBrowserClient(localStorage)는 SSR 에서 못 읽으므로 반드시 이 쿠키 클라이언트로.
 */
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { SUPABASE_URL, SUPABASE_ANON_KEY, AUTH_OPTIONS } from './env';

type CookieToSet = { name: string; value: string; options?: CookieOptions };

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (list: CookieToSet[]) => {
        try {
          list.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Server Component 에서 set 호출 시 throw — 무시(쿠키 쓰기는 middleware 가 전담).
        }
      },
    },
    auth: { ...AUTH_OPTIONS },
  });
}

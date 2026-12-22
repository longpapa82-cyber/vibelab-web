/**
 * Supabase 환경변수 — trim + 존재 검증 가드.
 * 앱 supabase.ts 의 "빈 문자열이 createClient 를 throw 시킴" 함정(#12) 계승:
 * ?? 는 '' 를 통과시켜 초기화 실패를 유발하므로, 비어있지 않은 문자열일 때만 통과.
 */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

if (!url || !key) {
  throw new Error(
    'Supabase env missing — set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY (see .env.example)',
  );
}

export const SUPABASE_URL = url;
export const SUPABASE_ANON_KEY = key;

/** 3-클라이언트 공통 auth 옵션 — OAuth CSRF 가드(앱 supabase.ts 주석 계승). */
export const AUTH_OPTIONS = {
  detectSessionInUrl: false,
  flowType: 'pkce',
} as const;

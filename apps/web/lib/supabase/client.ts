/**
 * Browser 전용 Supabase 클라이언트 — Client Component 에서 사용.
 * @supabase/ssr 이 쿠키↔인메모리 세션 동기화를 담당.
 */
'use client';

import { createBrowserClient } from '@supabase/ssr';
import { SUPABASE_URL, SUPABASE_ANON_KEY, AUTH_OPTIONS } from './env';

export function createClient() {
  return createBrowserClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { ...AUTH_OPTIONS },
  });
}

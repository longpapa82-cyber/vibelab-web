'use client';

/**
 * 세션 Context — 루트 1회 구독(앱 AuthProvider 단일화 교훈).
 * 화면마다 재구독하면 파생값이 한 프레임 늦게 참이 되는 버그 방지.
 * initialUser 는 서버(쿠키)에서 주입 → 첫 페인트부터 로그인 상태 정확(깜빡임 없음).
 */
import { createContext, useContext, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';

interface AuthState {
  user: User | null;
}

const AuthCtx = createContext<AuthState>({ user: null });

export function AuthProvider({
  initialUser,
  children,
}: {
  initialUser: User | null;
  children: React.ReactNode;
}) {
  const [user, setUser] = useState<User | null>(initialUser);

  // 서버 재실행(router.refresh)으로 initialUser prop 이 바뀌면 state 동기화.
  // (서버액션 로그인/로그아웃 후 쿠키만 바뀌고 onAuthStateChange 가 안 뜨는 경우 보강 —
  //  로그인 직후 새로고침 전까지 로그인 버튼이 남던 버그.)
  useEffect(() => {
    setUser(initialUser);
  }, [initialUser]);

  useEffect(() => {
    const supabase = createClient();
    // 마운트 시 현재 세션 1회 재확인(쿠키 기준) — 서버액션 로그인 직후 보강.
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) setUser(data.user);
    });
    // 루트 1회 구독 — 클라 로그인(OAuth 등)·로그아웃 즉시 반영.
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  return <AuthCtx.Provider value={{ user }}>{children}</AuthCtx.Provider>;
}

export function useAuth(): AuthState {
  return useContext(AuthCtx);
}

'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { safeNext } from '@/lib/safe-next';
import { loginAction } from '../actions';

export function LoginForm({ next = '/' }: { next?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    startTransition(async () => {
      const res = await loginAction(email, password);
      if (res.ok) {
        router.push(safeNext(next)); // 원래 목적지로 복귀(L-08), origin 재검증
        router.refresh(); // 서버 컴포넌트(layout) 재실행 → AuthProvider initialUser 갱신
      } else setError(res.error);
    });
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <label className="auth-field">
        <span className="auth-label">이메일</span>
        <input
          className="auth-input"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </label>
      <label className="auth-field">
        <span className="auth-label">비밀번호</span>
        <input
          className="auth-input"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </label>
      {error ? <p className="auth-error">{error}</p> : null}
      <button className="auth-btn" type="submit" disabled={pending || !email || !password}>
        {pending ? '로그인 중…' : '이메일로 로그인'}
      </button>
    </form>
  );
}

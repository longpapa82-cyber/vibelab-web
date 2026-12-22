import type { Metadata } from 'next';
import Link from 'next/link';
import { GoogleButton } from '../GoogleButton';
import { AppleButton } from '../AppleButton';
import { LoginForm } from './LoginForm';
import '../auth.css';

export const metadata: Metadata = {
  title: '로그인 — VibeLab',
  robots: { index: false },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  // 서버에서는 origin 비교가 불가하므로 형식만 검증(// \ 차단). 클라 safeNext 가 origin 재검증.
  const rawNext = next && next.startsWith('/') && !next.startsWith('//') && !next.includes('\\') ? next : '/';

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <Link href="/" className="auth-back">
          ← 홈으로 돌아가기
        </Link>
        <Link href="/" className="auth-brand">
          VibeLab
        </Link>
        <h1 className="auth-title">로그인</h1>
        <p className="auth-sub">작품에 응원을 남기고 나만의 작품을 공유하세요.</p>

        {/* 2026 트렌드: 소셜 로그인 상단. Apple = 기존 iOS 회원 웹 로그인(H-04) */}
        <GoogleButton next={rawNext} />
        <AppleButton next={rawNext} />
        <div className="auth-divider">또는 이메일로</div>

        <LoginForm next={rawNext} />
        <p className="auth-foot">
          아직 계정이 없으신가요? <Link href="/signup">가입하기</Link>
        </p>
      </div>
    </div>
  );
}

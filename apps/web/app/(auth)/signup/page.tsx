import type { Metadata } from 'next';
import Link from 'next/link';
import { GoogleButton } from '../GoogleButton';
import { AppleButton } from '../AppleButton';
import { SignupForm } from './SignupForm';
import '../auth.css';

export const metadata: Metadata = {
  title: '가입 — VibeLab',
  robots: { index: false },
};

export default function SignupPage() {
  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <Link href="/" className="auth-back">
          ← 홈으로 돌아가기
        </Link>
        <Link href="/" className="auth-brand">
          VibeLab
        </Link>
        <h1 className="auth-title">가입하기</h1>
        <p className="auth-sub">소셜 계정으로 간편하게 시작하거나, 이메일로 가입하세요.</p>

        {/* 2026 트렌드: 소셜 로그인 상단 */}
        <GoogleButton next="/" />
        <AppleButton next="/" />
        <div className="auth-divider">또는 이메일로</div>

        <SignupForm />
        <p className="auth-foot">
          이미 계정이 있으신가요? <Link href="/login">로그인</Link>
        </p>
      </div>
    </div>
  );
}

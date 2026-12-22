import type { Metadata } from 'next';
import { ConsentForm } from './ConsentForm';
import '../(auth)/auth.css';

export const metadata: Metadata = {
  title: '약관 동의 — VibeLab',
  robots: { index: false },
};

type Params = { searchParams: Promise<{ next?: string }> };

export default async function ConsentPage({ searchParams }: Params) {
  const { next } = await searchParams;
  // next 는 ConsentForm 에서 내부경로 검증 후 사용
  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <h1 className="auth-title">약관 동의</h1>
        <p className="auth-sub">서비스 이용을 위해 필수 약관에 동의해주세요.</p>
        <ConsentForm next={next ?? '/'} />
      </div>
    </div>
  );
}

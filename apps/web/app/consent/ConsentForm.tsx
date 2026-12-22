'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { Consent } from '@vibelab/core/authService';
import { createClient } from '@/lib/supabase/client';
import { safeNext } from '@/lib/safe-next';
import { saveConsentAction } from '../(auth)/actions';

export function ConsentForm({ next }: { next: string }) {
  const router = useRouter();
  const dest = safeNext(next);
  const [consent, setConsent] = useState<Consent>({
    terms: false,
    privacy: false,
    age14: false,
    marketing: false,
  });
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  const allRequired = consent.terms && consent.privacy && consent.age14;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!allRequired) {
      setError('필수 약관에 모두 동의해주세요.');
      return;
    }
    startTransition(async () => {
      const res = await saveConsentAction(consent);
      if (res.ok) router.push(dest);
      else setError(res.error);
    });
  }

  // 동의 거부하고 나갈 경로 — 로그아웃(H-01: 거부 후 이탈 경로 보장)
  async function onSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut({ scope: 'local' });
    router.push('/');
    router.refresh();
  }

  return (
    <form onSubmit={submit}>
      <div style={{ margin: '1rem 0' }}>
        <label className="auth-check">
          <input
            type="checkbox"
            checked={consent.terms}
            onChange={(e) => setConsent((c) => ({ ...c, terms: e.target.checked }))}
          />
          <span>
            <span className="auth-check-req">[필수]</span>{' '}
            <Link href="/terms" target="_blank" className="auth-check-link">
              이용약관
            </Link>
            에 동의합니다.
          </span>
        </label>
        <label className="auth-check">
          <input
            type="checkbox"
            checked={consent.privacy}
            onChange={(e) => setConsent((c) => ({ ...c, privacy: e.target.checked }))}
          />
          <span>
            <span className="auth-check-req">[필수]</span>{' '}
            <Link href="/privacy" target="_blank" className="auth-check-link">
              개인정보 처리방침
            </Link>
            에 동의합니다. <span className="auth-check-note">(개인정보 국외 이전 포함)</span>
          </span>
        </label>
        <label className="auth-check">
          <input
            type="checkbox"
            checked={consent.age14}
            onChange={(e) => setConsent((c) => ({ ...c, age14: e.target.checked }))}
          />
          <span>
            <span className="auth-check-req">[필수]</span> 만 14세 이상입니다.
          </span>
        </label>
        <label className="auth-check">
          <input
            type="checkbox"
            checked={consent.marketing}
            onChange={(e) => setConsent((c) => ({ ...c, marketing: e.target.checked }))}
          />
          <span>[선택] 마케팅 정보 수신에 동의합니다.</span>
        </label>
      </div>
      {error ? <p className="auth-error">{error}</p> : null}
      <button className="auth-btn" type="submit" disabled={pending || !allRequired}>
        {pending ? '저장 중…' : '동의하고 시작하기'}
      </button>
      <button type="button" className="auth-link-btn" onClick={onSignOut} disabled={pending}>
        동의하지 않고 로그아웃
      </button>
    </form>
  );
}

'use client';

/**
 * 2단계 OTP 가입. [1] 이메일 → 코드발송. [2] 코드+비번+닉네임+동의 → 계정생성+자동로그인.
 * 민감 호출은 서버액션 경유(비번·코드 브라우저 노출 최소화).
 */
import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { Consent } from '@vibelab/core/authService';
import { sendOtpAction, verifyOtpAction } from '../actions';
import { isValidEmail, isValidNickname, validatePassword } from './validation';

type Step = 'email' | 'verify';

const REQUIRED_CONSENT = { terms: false, privacy: false, age14: false } as const;

export function SignupForm() {
  const router = useRouter();
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [reveal, setReveal] = useState(false);
  const [nickname, setNickname] = useState('');
  const [consent, setConsent] = useState<Consent>({ ...REQUIRED_CONSENT, marketing: false });
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!isValidEmail(email)) {
      setError('올바른 이메일 형식이 아니에요.');
      return;
    }
    startTransition(async () => {
      const res = await sendOtpAction(email);
      if (res.ok) setStep('verify');
      else setError(res.error); // 409 EMAIL_EXISTS → "이미 가입된 이메일" 등
    });
  }

  function verify(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!isValidNickname(nickname)) {
      setError('닉네임은 1~20자로 입력해주세요.');
      return;
    }
    const pwErr = validatePassword(password);
    if (pwErr) {
      setError(pwErr);
      return;
    }
    if (password !== password2) {
      setError('비밀번호가 일치하지 않아요.');
      return;
    }
    if (!consent.terms || !consent.privacy || !consent.age14) {
      setError('필수 약관에 모두 동의해주세요.');
      return;
    }
    startTransition(async () => {
      const res = await verifyOtpAction({ email, code, password, nickname, consent });
      if (res.ok) {
        router.push('/');
        router.refresh(); // 서버 컴포넌트 재실행 → 로그인 상태 즉시 반영
      } else setError(res.error);
    });
  }

  if (step === 'email') {
    return (
      <>
        <form onSubmit={sendCode} noValidate>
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
          {error ? <p className="auth-error">{error}</p> : null}
          <button className="auth-btn" type="submit" disabled={pending || !email}>
            {pending ? '발송 중…' : '인증코드 받기'}
          </button>
        </form>
      </>
    );
  }

  return (
    <>
      <h1 className="auth-title">인증 완료</h1>
      <p className="auth-sub">{email}로 보낸 6자리 코드를 입력하세요.</p>
      <form onSubmit={verify} noValidate>
        <label className="auth-field">
          <span className="auth-label">인증코드</span>
          <input
            className="auth-input"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            required
          />
        </label>
        <label className="auth-field">
          <span className="auth-label">닉네임</span>
          <input
            className="auth-input"
            placeholder="닉네임 (1~20자)"
            maxLength={20}
            autoComplete="off"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            required
          />
        </label>
        <label className="auth-field">
          <span className="auth-label">비밀번호</span>
          <div className="auth-pw">
            <input
              className="auth-input"
              type={reveal ? 'text' : 'password'}
              placeholder="비밀번호 (6자 이상)"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button
              type="button"
              className="auth-pw-toggle"
              onClick={() => setReveal((r) => !r)}
              aria-label={reveal ? '비밀번호 숨기기' : '비밀번호 표시'}
            >
              {reveal ? '숨김' : '표시'}
            </button>
          </div>
        </label>
        <label className="auth-field">
          <span className="auth-label">비밀번호 확인</span>
          <input
            className="auth-input"
            type={reveal ? 'text' : 'password'}
            placeholder="비밀번호 확인"
            autoComplete="new-password"
            value={password2}
            onChange={(e) => setPassword2(e.target.value)}
            required
          />
          {password2.length > 0 && password !== password2 ? (
            <p className="auth-hint" style={{ color: 'var(--color-like)' }}>
              비밀번호가 일치하지 않아요
            </p>
          ) : null}
        </label>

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
        <button
          className="auth-btn"
          type="submit"
          disabled={pending || !code || !password || !password2}
        >
          {pending ? '가입 중…' : '가입 완료'}
        </button>
      </form>
    </>
  );
}

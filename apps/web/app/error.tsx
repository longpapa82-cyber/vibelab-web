'use client';

/**
 * 전역 에러 바운더리 — 서버 컴포넌트(피드·프로필 등)의 DB/네트워크 오류를
 * 날것의 500 대신 안내 UI 로 받는다. reset() 으로 재시도.
 */
import { useEffect } from 'react';
import Link from 'next/link';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // 서버 digest 로 원인 추적(민감정보는 클라에 노출 안 됨)
    console.error('[page error]', error.digest ?? error.message);
  }, [error]);

  return (
    <main
      style={{
        maxWidth: 480,
        margin: '0 auto',
        padding: 'var(--space-gutter)',
        textAlign: 'center',
        minHeight: '50vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '1rem',
      }}
    >
      <span style={{ fontSize: '2.5rem' }} aria-hidden>
        ⚠️
      </span>
      <h1
        style={{
          fontFamily: 'var(--font-display)',
          fontSize: 'var(--text-headline)',
          margin: 0,
        }}
      >
        일시적인 오류가 발생했어요
      </h1>
      <p style={{ color: 'var(--color-ink-soft)', margin: 0 }}>
        잠시 후 다시 시도해주세요. 계속되면 새로고침해주세요.
      </p>
      <div style={{ display: 'flex', gap: 10, marginTop: '0.5rem' }}>
        <button
          type="button"
          onClick={reset}
          style={{
            padding: '11px 22px',
            borderRadius: 'var(--radius)',
            border: 'none',
            background: 'var(--color-accent)',
            color: '#fff',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          다시 시도
        </button>
        <Link
          href="/"
          style={{
            padding: '11px 22px',
            borderRadius: 'var(--radius)',
            border: '1px solid var(--color-border-hi)',
            background: 'var(--color-surface)',
            color: 'var(--color-ink)',
            fontWeight: 600,
            textDecoration: 'none',
          }}
        >
          홈으로
        </Link>
      </div>
    </main>
  );
}

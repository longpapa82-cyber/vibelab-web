import Link from 'next/link';

/**
 * 404 — 삭제·숨김된 작품/프로필 공유 링크 착지점(설계 C2). 앱 유도 CTA 포함.
 */
export default function NotFound() {
  return (
    <main
      style={{
        maxWidth: 520,
        margin: '0 auto',
        padding: '20vh 24px',
        textAlign: 'center',
      }}
    >
      <p
        style={{
          fontFamily: 'var(--font-mono)',
          fontSize: 'var(--text-eyebrow)',
          letterSpacing: '0.08em',
          color: 'var(--color-ink-faint)',
          textTransform: 'uppercase',
        }}
      >
        404
      </p>
      <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-headline)', margin: '0.3em 0' }}>
        찾을 수 없어요
      </h1>
      <p style={{ color: 'var(--color-ink-soft)', lineHeight: 1.6 }}>
        작품이 삭제되었거나 주소가 올바르지 않습니다.
      </p>
      <div style={{ marginTop: '1.5rem', display: 'flex', gap: 12, justifyContent: 'center' }}>
        <Link
          href="/"
          style={{
            background: 'var(--color-solid-btn)',
            color: 'var(--color-white)',
            padding: '11px 20px',
            borderRadius: 'var(--radius)',
            textDecoration: 'none',
            fontWeight: 600,
          }}
        >
          피드로 가기
        </Link>
      </div>
    </main>
  );
}

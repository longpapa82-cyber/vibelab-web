import { STORES } from '@/lib/site-content';
import './store-badges.css';

/**
 * 앱 설치 배지 — Apple/Google 공식 락업 형식(검은 배지, 정확한 비율).
 * App Store(live) + Google Play(출시 예정). 커스텀 버튼 아닌 공식 배지 느낌.
 */
export function StoreBadges({ size = 'md' }: { size?: 'md' | 'lg' }) {
  return (
    <div className={`sb-row sb-${size}`}>
      <a
        className="sb-badge"
        href={STORES.ios.url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="App Store에서 다운로드"
      >
        <AppleLogo />
        <span className="sb-txt">
          <span className="sb-small">Download on the</span>
          <span className="sb-big">App Store</span>
        </span>
      </a>

      {STORES.android.status === 'live' ? (
        <a
          className="sb-badge"
          href={STORES.android.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Google Play에서 다운로드"
        >
          <PlayLogo />
          <span className="sb-txt">
            <span className="sb-small">GET IT ON</span>
            <span className="sb-big">Google Play</span>
          </span>
        </a>
      ) : (
        <span className="sb-badge sb-soon" aria-label="Google Play 출시 예정">
          <PlayLogo muted />
          <span className="sb-txt">
            <span className="sb-small">COMING SOON</span>
            <span className="sb-big">Google Play</span>
          </span>
        </span>
      )}
    </div>
  );
}

function AppleLogo() {
  return (
    <svg className="sb-logo" viewBox="0 0 24 24" width="24" height="24" aria-hidden fill="currentColor">
      <path d="M17.05 12.04c-.03-2.6 2.13-3.85 2.22-3.91-1.21-1.77-3.1-2.01-3.77-2.04-1.6-.16-3.13.94-3.94.94-.81 0-2.07-.92-3.4-.9-1.75.03-3.36 1.02-4.26 2.58-1.82 3.16-.47 7.84 1.3 10.41.86 1.26 1.89 2.67 3.24 2.62 1.3-.05 1.79-.84 3.36-.84 1.57 0 2.01.84 3.39.81 1.4-.02 2.28-1.28 3.14-2.55.99-1.46 1.4-2.88 1.42-2.95-.03-.01-2.72-1.04-2.75-4.13zM14.6 4.2c.72-.87 1.2-2.08 1.07-3.29-1.03.04-2.28.69-3.02 1.56-.66.77-1.24 2-1.08 3.18 1.15.09 2.32-.58 3.03-1.45z" />
    </svg>
  );
}

function PlayLogo({ muted = false }: { muted?: boolean }) {
  if (muted) {
    return (
      <svg className="sb-logo" viewBox="0 0 24 24" width="22" height="22" aria-hidden fill="currentColor">
        <path d="M3.6 2.3c-.3.2-.5.5-.5 1v17.4c0 .5.2.8.5 1l10-10.7L3.6 2.3zM16.9 8.4L4.5 1.6l9.1 9.3 3.3-2.5zM16.9 15.6L5.4 22.2l8.2-8.3 3.3 1.7zM20.4 10.9c.6.4.6 1.8 0 2.2l-2.4 1.4-3.5-2.5 3.5-2.5 2.4 1.4z" />
      </svg>
    );
  }
  return (
    <svg className="sb-logo" viewBox="0 0 24 24" width="22" height="22" aria-hidden>
      <path d="M3.6 2.3c-.3.2-.5.5-.5 1v17.4c0 .5.2.8.5 1l10-10.7L3.6 2.3z" fill="#34D399" />
      <path d="M16.9 8.4 4.5 1.6c.3-.1.6 0 .9.2l11.5 6.6z" fill="#60A5FA" />
      <path d="M16.9 15.6 5.4 22.2c-.3.2-.6.3-.9.2l12.4-6.8z" fill="#F43F6B" />
      <path d="M20.4 10.9c.6.4.6 1.8 0 2.2l-2.4 1.4-3.5-2.5 3.5-2.5 2.4 1.4z" fill="#FBBF24" />
    </svg>
  );
}

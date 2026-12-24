/**
 * 앱 설치 고정 배너 — 상시 노출(닫기 없음). "VibeLab 전 기능을 앱으로도" 상시 유도.
 * 쿨화이트 미니멀(hairline·절제). 서버 컴포넌트(상호작용 없음).
 */
import { STORES } from '@/lib/site-content';
import { StoreBadges } from './StoreBadges';
import './app-install-banner.css';

export function AppInstallBanner() {
  const androidLive = STORES.android.status === 'live';

  return (
    <aside className="aib" aria-label="앱 설치 안내">
      <div className="aib-copy">
        <p className="aib-eyebrow">VIBELAB APP</p>
        <p className="aib-head">
          웹에서 하던 작업, 앱에서도 그대로 이어가세요.
          {!androidLive ? <span className="aib-note"> Android는 곧 출시됩니다.</span> : null}
        </p>
      </div>
      <div className="aib-actions">
        <StoreBadges />
      </div>
    </aside>
  );
}

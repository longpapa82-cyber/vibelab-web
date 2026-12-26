'use client';

import { useEffect, useState } from 'react';
import { STORES } from '@/lib/site-content';
import { detectPlatform, type Platform } from '@/lib/device';
import './smart-app-banner.css';

/**
 * 하단 플로팅 앱 유도 카드 — 공유받은 모바일 방문자를 올바른 스토어로.
 *
 * 스마트 라우팅: 공유 URL은 1개(vibelab.link/post/{id})지만, 이 컴포넌트가
 * User-Agent를 감지해 iOS → App Store, Android → Play Store 로 분기한다.
 * 데스크톱은 숨김(웹에서 그대로 이용).
 *
 * SSOT: STORES(site-content.ts). Android가 Play 미출시(status: 'coming-soon')면
 * 배너를 띄우지 않는다 → 깨진 링크 방지. Play 출시 후 status를 'live'로,
 * url을 Play 링크로 바꾸면 Android 배너가 자동 활성화(코드 수정 0).
 *
 * 유니버설/앱 링크(설치자 앱 직행)는 별개 기능으로 현재 비활성(P3).
 * 이 배너는 "앱 미설치자를 스토어로" 보내는 역할만 한다.
 */

const DISMISS_KEY = 'vibelab.appbanner.dismissed';

type BannerTarget = { label: string; href: string } | null;

function resolveTarget(platform: Platform): BannerTarget {
  if (platform === 'ios') {
    const ios = STORES.ios;
    if (ios.status !== 'live' || !ios.url) return null;
    return { label: 'App Store에서 받기', href: ios.url };
  }
  if (platform === 'android') {
    const android = STORES.android;
    // Play 미출시면 배너 안 띄움(깨진 링크 방지). 출시 후 status·url만 바꾸면 자동 활성화.
    if (android.status !== 'live' || !android.url) return null;
    return { label: 'Play 스토어에서 받기', href: android.url };
  }
  return null; // desktop / unknown → 웹 그대로
}

export function SmartAppBanner() {
  // SSR·초기 렌더에서는 숨김(hydration mismatch 방지). 마운트 후 플랫폼 판별.
  const [target, setTarget] = useState<BannerTarget>(null);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    let alreadyDismissed = false;
    try {
      alreadyDismissed = sessionStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      // sessionStorage 접근 불가(프라이빗 모드 등) → 닫힘 상태 무시하고 표시 시도
    }
    if (alreadyDismissed) return;

    const resolved = resolveTarget(detectPlatform());
    if (resolved) {
      setTarget(resolved);
      setDismissed(false);
    }
  }, []);

  if (dismissed || !target) return null;

  const close = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // 저장 실패해도 이 세션 동안은 상태로 닫힘 유지
    }
  };

  return (
    <aside className="sab" role="complementary" aria-label="앱 설치 안내">
      <span className="sab-icon" aria-hidden>
        <img src="/icon.svg" alt="" width={40} height={40} />
      </span>
      <div className="sab-text">
        <p className="sab-title">앱에서 더 편하게</p>
        <p className="sab-sub">VibeLab 앱으로 작품을 더 매끄럽게 둘러보세요.</p>
      </div>
      <a className="sab-cta" href={target.href} target="_blank" rel="noopener noreferrer">
        {target.label}
      </a>
      <button className="sab-close" onClick={close} aria-label="닫기" type="button">
        ✕
      </button>
    </aside>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { detectPlatform, type Platform } from '@/lib/device';

/**
 * 작품 상세의 "받기/보러가기" 버튼 — post_type·플랫폼 연동.
 *
 * web 작품: 웹 링크 1개("작품 보러가기").
 * app 작품: 방문자 플랫폼에 맞는 스토어 버튼(iOS→App Store, Android→Play).
 *   데스크톱은 보유한 링크 전부 노출. 링크 없는 app 작품은 서버 검증으로 차단됨(최소 1개 보장).
 *
 * 서버 페이지는 ISR 캐시라 UA 분기 불가 → 클라이언트에서 detectPlatform()으로 버튼만 분기.
 */

type Props = {
  type: 'web' | 'app';
  webLink: string | null; // safeUrl 통과한 웹/데모 링크
  iosLink: string | null;
  androidLink: string | null;
};

type Btn = { label: string; href: string };

/** URL 의 hostname 이 허용 도메인(정확히 일치하거나 그 서브도메인)인지. 문자열 포함(우회 가능) 금지. */
function isHost(url: string, domain: string): boolean {
  try {
    const h = new URL(url).hostname.toLowerCase();
    return h === domain || h.endsWith('.' + domain);
  } catch {
    return false;
  }
}

/**
 * 스토어 버튼 라벨 결정(B2-M01): 호스트가 공식 스토어일 때만 "App Store/Play 받기" 라벨.
 * 임의 http(s) 주소를 공식 스토어 버튼으로 표시하면 피싱·오인 유도 → 비공식 호스트는 '앱 링크 ↗'.
 */
function storeBtn(url: string | null, kind: 'ios' | 'android'): Btn | null {
  if (!url) return null;
  const official = kind === 'ios' ? isHost(url, 'apple.com') : isHost(url, 'play.google.com');
  const label = official
    ? kind === 'ios' ? 'App Store에서 받기' : 'Play 스토어에서 받기'
    : '앱 링크 ↗';
  return { label, href: url };
}

function buildButtons(platform: Platform, p: Props): Btn[] {
  const web = p.webLink ? [{ label: '작품 보러가기 ↗', href: p.webLink }] : [];

  if (p.type === 'web') return web;

  const ios = storeBtn(p.iosLink, 'ios');
  const android = storeBtn(p.androidLink, 'android');

  // 모바일: 해당 플랫폼 우선, 없으면 다른 스토어/웹 폴백(최소 1개는 보장됨).
  if (platform === 'ios') {
    const primary = ios ?? android;
    return primary ? [primary] : web;
  }
  if (platform === 'android') {
    const primary = android ?? ios;
    return primary ? [primary] : web;
  }

  // 데스크톱/unknown: 보유한 링크 전부(App Store·Play·웹).
  return [...(ios ? [ios] : []), ...(android ? [android] : []), ...web];
}

export function PostLinks(props: Props) {
  // SSR·초기엔 플랫폼 미확정 → 데스크톱 기준(전부 노출)으로 폴백, 마운트 후 재판별.
  const [platform, setPlatform] = useState<Platform>('desktop');
  useEffect(() => {
    setPlatform(detectPlatform());
  }, []);

  const buttons = buildButtons(platform, props);
  if (buttons.length === 0) return null;

  return (
    <div className="pd-cta">
      {buttons.map((b) => (
        <a
          key={b.href}
          className="pd-btn"
          href={b.href}
          target="_blank"
          rel="noopener noreferrer nofollow"
        >
          {b.label}
        </a>
      ))}
    </div>
  );
}

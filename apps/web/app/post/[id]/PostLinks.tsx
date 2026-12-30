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

/**
 * 버튼 종류 — 색/아이콘 위계를 결정.
 *  ios/android: 공식 스토어 배지 톤(식별성). web: 작품 보러가기(강조). external: 비공식 링크(중립).
 */
type BtnKind = 'ios' | 'android' | 'web' | 'external';
type Btn = { label: string; href: string; kind: BtnKind };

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
 * 스토어 버튼 결정(B2-M01): 호스트가 공식 스토어일 때만 공식 문구·배지 톤.
 * 임의 http(s) 주소를 공식 스토어 버튼으로 표시하면 피싱·오인 유도 → 비공식 호스트는 중립 '앱 링크'.
 * 문구는 Apple·Google 공식 가이드라인("Download on the App Store"/"Get it on Google Play")의 한국어 표기.
 */
function storeBtn(url: string | null, store: 'ios' | 'android'): Btn | null {
  if (!url) return null;
  const official = store === 'ios' ? isHost(url, 'apple.com') : isHost(url, 'play.google.com');
  if (!official) return { label: '앱 링크 열기', href: url, kind: 'external' };
  return store === 'ios'
    ? { label: 'App Store에서 다운로드', href: url, kind: 'ios' }
    : { label: 'Google Play에서 다운로드', href: url, kind: 'android' };
}

function buildButtons(platform: Platform, p: Props): Btn[] {
  const web: Btn[] = p.webLink ? [{ label: '작품 보러가기', href: p.webLink, kind: 'web' }] : [];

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

/** 플랫폼 식별 아이콘 — 버튼 좌측. 공식 로고 배지를 변형하지 않고, 자체 버튼에 심볼만 인라인. */
function BtnIcon({ kind }: { kind: BtnKind }) {
  if (kind === 'ios') {
    // Apple 로고
    return (
      <svg className="pd-btn-ico" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
        <path
          fill="currentColor"
          d="M11.04 8.49c.02 1.86 1.64 2.48 1.66 2.49-.01.05-.26.9-.86 1.78-.52.77-1.06 1.53-1.9 1.55-.83.02-1.1-.49-2.05-.49-.95 0-1.25.47-2.03.5-.82.03-1.44-.83-1.97-1.6C2.82 11.6 2 8.73 3.14 6.79c.56-.96 1.57-1.56 2.66-1.58.8-.01 1.56.54 2.05.54.49 0 1.41-.67 2.38-.57.4.02 1.54.16 2.28 1.23-.06.04-1.36.79-1.47 2.08Zm-1.57-4.07c.43-.52.72-1.25.64-1.97-.62.03-1.37.41-1.82.93-.4.46-.75 1.2-.66 1.9.69.06 1.4-.35 1.84-.86Z"
        />
      </svg>
    );
  }
  if (kind === 'android') {
    // Google Play 삼각형(단독 다운로드 버튼으로 쓰지 말라는 규정은 공식 '프리즘 배지' 대상 — 여기선 자체 심볼)
    return (
      <svg className="pd-btn-ico" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
        <path fill="currentColor" d="M3 2.2v11.6c0 .33.37.52.64.33l8.4-5.8a.4.4 0 0 0 0-.66L3.64 1.87A.4.4 0 0 0 3 2.2Z" />
      </svg>
    );
  }
  if (kind === 'web') {
    return (
      <svg className="pd-btn-ico" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
        <path
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13Zm-6 6.5h12M8 1.5c1.7 1.7 2.6 4 2.6 6.5S9.7 12.8 8 14.5C6.3 12.8 5.4 10.5 5.4 8S6.3 3.2 8 1.5Z"
        />
      </svg>
    );
  }
  // external — 사선 화살표
  return (
    <svg className="pd-btn-ico" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M6 3h7v7M13 3 4 12"
      />
    </svg>
  );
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
          className={`pd-btn pd-btn--${b.kind}`}
          href={b.href}
          target="_blank"
          rel="noopener noreferrer nofollow"
        >
          <BtnIcon kind={b.kind} />
          <span className="pd-btn-label">{b.label}</span>
        </a>
      ))}
    </div>
  );
}

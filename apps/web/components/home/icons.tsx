/**
 * 홈 랜딩 아이콘 — 이모지 대체(목업 느낌 제거). 1.75 stroke 라인 아이콘, currentColor.
 * 쿨화이트 미니멀: 절제된 선, 장식 최소.
 */
import type { SVGProps } from 'react';

const base: SVGProps<SVGSVGElement> = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  width: 24,
  height: 24,
  'aria-hidden': true,
};

/** 관객/노출 — 눈 */
export function IconAudience(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...base} {...props}>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

/** 반응/좋아요 — 하트 + 스파크 */
export function IconSpark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...base} {...props}>
      <path d="M12 20s-6.5-4.3-8.8-8.3C1.6 8.4 3.3 5 6.4 5c1.9 0 3 1 3.6 2 .6-1 1.7-2 3.6-2 3.1 0 4.8 3.4 3.2 6.7C18.5 15.7 12 20 12 20Z" />
    </svg>
  );
}

/** 랭킹 — 트로피 */
export function IconTrophy(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...base} {...props}>
      <path d="M7 4h10v4a5 5 0 0 1-10 0V4Z" />
      <path d="M7 6H4a2 2 0 0 0 0 4h1.5M17 6h3a2 2 0 0 1 0 4h-1.5" />
      <path d="M10 13.5V17M14 13.5V17M8 20h8M9 20v-1.5a1.5 1.5 0 0 1 1.5-1.5h3a1.5 1.5 0 0 1 1.5 1.5V20" />
    </svg>
  );
}

/** 포트폴리오 — 레이어 */
export function IconLayers(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...base} {...props}>
      <path d="M12 3 3 8l9 5 9-5-9-5Z" />
      <path d="m3 13 9 5 9-5M3 18l9 5 9-5" opacity="0.5" />
    </svg>
  );
}

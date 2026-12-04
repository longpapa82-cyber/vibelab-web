import './icon.css';

/**
 * 브랜드 커스텀 아이콘 세트 — 이모지 대체.
 * Duotone 스타일: 옅은 인디고 면(i-fill) + 인디고 라인(currentColor).
 * OS별 렌더 편차 없이 시그니처 톤으로 통일. 24×24 그리드, stroke 1.6, round join.
 */

export type IconName =
  | 'upload' | 'vote' | 'rank' | 'profile'
  | 'sparkle' | 'comment' | 'share' | 'check';

const PATHS: Record<IconName, JSX.Element> = {
  // 작품 공유(올리기): 위로 향한 업로드 트레이
  upload: (
    <>
      <path className="i-fill" d="M4 14v4.2A1.8 1.8 0 0 0 5.8 20h12.4a1.8 1.8 0 0 0 1.8-1.8V14Z" />
      <path className="i-line" d="M4 14v4.2A1.8 1.8 0 0 0 5.8 20h12.4a1.8 1.8 0 0 0 1.8-1.8V14M12 15V4m0 0L8 8m4-4 4 4" />
    </>
  ),
  // 투표/좋아요: 하트
  vote: (
    <>
      <path className="i-fill" d="M12 20S4 15 4 9.2A3.8 3.8 0 0 1 12 7a3.8 3.8 0 0 1 8 2.2C20 15 12 20 12 20Z" />
      <path className="i-line" d="M12 20S4 15 4 9.2A3.8 3.8 0 0 1 12 7a3.8 3.8 0 0 1 8 2.2C20 15 12 20 12 20Z" />
    </>
  ),
  // 랭킹: 트로피
  rank: (
    <>
      <path className="i-fill" d="M7 4h10v4a5 5 0 0 1-10 0Z" />
      <path className="i-line" d="M7 4h10v4a5 5 0 0 1-10 0ZM7 5H4.5v1.5A2.5 2.5 0 0 0 7 9M17 5h2.5v1.5A2.5 2.5 0 0 1 17 9M12 13v3m-3 4h6m-5 0 .6-4h4.8l.6 4" />
    </>
  ),
  // 메이커 프로필: 사람 배지
  profile: (
    <>
      <circle className="i-fill" cx="12" cy="9" r="3.4" />
      <path className="i-line" d="M12 12.4A3.4 3.4 0 1 0 12 5.6a3.4 3.4 0 0 0 0 6.8ZM5.5 19.5a6.5 6.5 0 0 1 13 0" />
    </>
  ),
  // AI/최신: 반짝임
  sparkle: (
    <>
      <path className="i-fill" d="M12 3.5c.5 3.9 1.6 5 5.5 5.5-3.9.5-5 1.6-5.5 5.5-.5-3.9-1.6-5-5.5-5.5 3.9-.5 5-1.6 5.5-5.5Z" />
      <path className="i-line" d="M12 3.5c.5 3.9 1.6 5 5.5 5.5-3.9.5-5 1.6-5.5 5.5-.5-3.9-1.6-5-5.5-5.5 3.9-.5 5-1.6 5.5-5.5ZM18 15.5c.3 1.7.8 2.2 2.5 2.5-1.7.3-2.2.8-2.5 2.5-.3-1.7-.8-2.2-2.5-2.5 1.7-.3 2.2-.8 2.5-2.5Z" />
    </>
  ),
  // 댓글/소통: 말풍선
  comment: (
    <>
      <path className="i-fill" d="M4 6.5A1.8 1.8 0 0 1 5.8 4.7h12.4A1.8 1.8 0 0 1 20 6.5v7A1.8 1.8 0 0 1 18.2 15.3H9l-5 4Z" />
      <path className="i-line" d="M4 6.5A1.8 1.8 0 0 1 5.8 4.7h12.4A1.8 1.8 0 0 1 20 6.5v7A1.8 1.8 0 0 1 18.2 15.3H9l-5 4Z" />
    </>
  ),
  // 공유: 노드 연결
  share: (
    <path className="i-line" d="M8 12a2.4 2.4 0 1 1-2.4-2.4A2.4 2.4 0 0 1 8 12Zm10-5.6a2.4 2.4 0 1 1-2.4-2.4A2.4 2.4 0 0 1 18 6.4Zm0 11.2a2.4 2.4 0 1 1-2.4-2.4A2.4 2.4 0 0 1 18 17.6ZM7.9 10.9l5.6-3.2m0 8.6-5.6-3.2" />
  ),
  check: <path className="i-line" d="M5 12.5 10 17.5 19 6.5" />,
};

interface IconProps {
  name: IconName;
  size?: number;
  className?: string;
}

export function Icon({ name, size = 24, className }: IconProps) {
  return (
    <svg
      className={`icon${className ? ` ${className}` : ''}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  );
}

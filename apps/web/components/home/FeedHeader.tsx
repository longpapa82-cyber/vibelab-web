import Link from 'next/link';
import './feed-header.css';

/**
 * 로그인 피드 헤더 — 에디토리얼 톤(랜딩 히어로와 일관).
 * 아이브로우(섹션 라벨) + 대담한 제목 + 설명. 서버 컴포넌트(날짜는 표기 안 함 — hydration 안전).
 */
export function FeedHeader({
  isFollowing,
  count,
}: {
  isFollowing: boolean;
  count?: number;
}) {
  return (
    <header className="fh">
      <div className="fh-main">
        <p className="fh-eyebrow">
          <span className="fh-eyebrow-rule" aria-hidden />
          {isFollowing ? 'FOLLOWING' : "TODAY'S PICKS"}
        </p>
        <h1 className="fh-title">{isFollowing ? '팔로잉' : '오늘의 작품'}</h1>
        <p className="fh-sub">
          {isFollowing ? (
            '내가 팔로우한 메이커들의 새 작품이에요.'
          ) : (
            <>
              새 작품을 구경하고, 마음에 들면 응원해주세요.{' '}
              <Link href="/submit" className="fh-link">
                내 작품 올리기 →
              </Link>
            </>
          )}
        </p>
      </div>
      {typeof count === 'number' && count > 0 ? (
        <p className="fh-stat" aria-hidden>
          <span className="fh-stat-num">{count}</span>
          <span className="fh-stat-label">
            {isFollowing ? '팔로잉\n작품' : '오늘의\n작품'}
          </span>
        </p>
      ) : null}
    </header>
  );
}

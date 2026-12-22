import Link from 'next/link';

/** 빈 상태 — 아이콘 + 안내 + 선택적 CTA. 회색 텍스트 대신 일관된 디자인. */
export function EmptyState({
  icon = '✦',
  text,
  ctaLabel,
  ctaHref,
}: {
  icon?: string;
  text: string;
  ctaLabel?: string;
  ctaHref?: string;
}) {
  return (
    <div className="empty-state">
      <span className="empty-state-icon" aria-hidden>
        {icon}
      </span>
      <p className="empty-state-text">{text}</p>
      {ctaLabel && ctaHref ? (
        <Link href={ctaHref} className="empty-state-cta">
          {ctaLabel}
        </Link>
      ) : null}
    </div>
  );
}

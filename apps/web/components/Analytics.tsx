import Script from 'next/script';

/**
 * Google Analytics 4 — 유입 측정.
 *
 * 측정 ID는 NEXT_PUBLIC_GA_ID env로 주입(Vercel Production). 값이 없으면
 * 스크립트를 로드하지 않음 → 로컬/프리뷰에서 프로덕션 GA에 데이터 오염 방지.
 *
 * strategy="afterInteractive": 페이지 인터랙티브 이후 로드 → LCP/FCP 영향 최소화.
 *
 * ⚠️ Vite(옛 홍보웹)→Next 전환 때 GA가 유실됐던 것을 복구(2026-12-26).
 */
export function Analytics() {
  const gaId = process.env.NEXT_PUBLIC_GA_ID;
  if (!gaId) return null;

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
        strategy="afterInteractive"
      />
      <Script id="ga4-init" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());
          gtag('config', '${gaId}');
        `}
      </Script>
    </>
  );
}

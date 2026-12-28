import { ORIGIN } from '@/lib/site';
import { SITE } from '@/lib/site-content';
import { safeJsonLd } from '@vibelab/core/seo';

/**
 * 사이트 전역 구조화 데이터(JSON-LD) — Organization + WebSite.
 *
 * 검색 결과에 브랜드명·로고(Organization)와 사이트링크 검색창(WebSite SearchAction)
 * 노출 가능성을 높인다. 작품/프로필 페이지엔 CreativeWork/ProfilePage JSON-LD가 별도로 있고,
 * 이건 루트 layout 에 1회 들어가는 사이트 정체성.
 *
 * <script> 데이터 컨텍스트라 safeJsonLd 로 </script>·U+2028 이스케이프(XSS 방어).
 */
export function SiteJsonLd() {
  const json = safeJsonLd([
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: SITE.nameEn,
      alternateName: SITE.name,
      url: ORIGIN,
      logo: `${ORIGIN}/icon.svg`,
      description: SITE.description,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: SITE.nameEn,
      url: ORIGIN,
      // 사이트링크 검색창 — /search?q={query} 가 라이브 200 확인됨.
      potentialAction: {
        '@type': 'SearchAction',
        target: {
          '@type': 'EntryPoint',
          urlTemplate: `${ORIGIN}/search?q={search_term_string}`,
        },
        'query-input': 'required name=search_term_string',
      },
    },
  ]);

  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}

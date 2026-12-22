/**
 * 사이트 상수 — origin(canonical·OG·JSON-LD URL), App Store ID.
 * origin 은 환경변수 우선(배포), 기본은 웹앱 서브도메인.
 */
export const ORIGIN = (
  process.env.NEXT_PUBLIC_SITE_ORIGIN?.trim() || 'https://app.vibelab.link'
).replace(/\/$/, '');

export const APP_STORE_ID = '6841915325';
// 썸네일 없는 콘텐츠의 공유 기본 이미지 — app/opengraph-image.tsx 가 코드로 생성(별도 파일 불필요).
export const FALLBACK_OG = `${ORIGIN}/opengraph-image`;

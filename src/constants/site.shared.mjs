/**
 * 사이트 단일 진실원본(SSOT) — React 컴포넌트와 빌드 스크립트가 공용.
 * .mjs 라 Node ESM 빌드 스크립트에서도 그대로 import 가능.
 *
 * ⚠️ TODO 값은 확정 후 이 파일 한 곳만 수정하면 사이트 전체 반영.
 */

// 사이트 기본 정보 ──────────────────────────────────────────────
// 배포 origin: 빌드 시 SITE_ORIGIN env로 주입(SSOT). 미설정 시 커스텀 도메인 기본값.
//  - 커스텀 도메인(현행):   SITE_ORIGIN=https://vibelab.link  (Cloudflare Pages, BASE_PATH=/)
//  - GitHub Pages 레거시:   SITE_ORIGIN=https://<user>.github.io/<repo>
// (Node 빌드스크립트는 process.env, 브라우저는 빌드타임에 이미 확정된 값 사용)
const ORIGIN =
  (typeof process !== 'undefined' && process.env && process.env.SITE_ORIGIN) ||
  'https://vibelab.link';

export const SITE = {
  name: '바이브랩',
  nameEn: 'VibeLab',
  origin: ORIGIN,
  tagline: 'AI로 만든 작품을 공유하는 곳', // App Store Subtitle
  // App Store Promotional Text 재사용.
  description:
    '바이브코딩으로 만든 웹·앱을 세상에 보여주세요. 투표와 댓글로 소통하고, 오늘의 랭킹에 도전하세요. AI 시대의 메이커를 위한 쇼케이스 커뮤니티.',
  locale: 'ko_KR',
};

// 스토어 링크 ──────────────────────────────────────────────────
// status: 'live' | 'coming-soon'. coming-soon 이면 StoreCTA가 "출시 예정" 배지로 표시.
// ⚠️ 출시 직후: ios.status 를 'live' 로만 바꾸면 전체 사이트 CTA가 실제 스토어로 전환.
export const STORES = {
  ios: {
    // App Store Connect 앱 생성 완료(ascAppId 6841915325) · 번들 com.hoonjaepark.vibelab.
    // 지역 세그먼트 생략 → Apple이 사용자 기기 지역으로 자동 라우팅.
    url: 'https://apps.apple.com/app/id6841915325',
    status: 'live', // iOS 출시 완료(2026-12, appId 6841915325 App Store 라이브 확인)
  },
  android: {
    // TODO: Android 빌드·Play 출시는 iOS 안정화 후(P2).
    url: '',
    status: 'coming-soon',
  },
};

// 회사/연락처 (법리 페이지·푸터) ─────────────────────────────────
// ✅전자상거래법 §10 사업자 신원정보 — 에이아이소프트(voiceBuddy와 동일 사업자, 실제값).
//   출처: voiceBuddy docs/store/terms.html(플레이스홀더 아님 확인, 2026-08-24).
export const COMPANY = {
  name: '에이아이소프트', // 상호
  ceo: '박훈재', // 대표자
  address: '경기도 안양시 동안구 관악대로339번길 72, 302호(관양동, 은빛설레임)', // 사업장 주소
  bizRegNo: '411-18-92743', // 사업자등록번호
  tel: '010-3446-9967', // 연락처
  // 통신판매업: 신고 면제 대상(공정위 고시 — 직전년도 통신판매 거래 50회 미만 또는 간이과세자).
  mailOrderSales: '신고 면제 대상',
  email: 'longpapa82@gmail.com', // 고객 문의
};

// 법리 페이지 유효일 ────────────────────────────────────────────
export const LEGAL = {
  effectiveDate: '2026-12-02', // vibelab-legal 기준 시행일
};

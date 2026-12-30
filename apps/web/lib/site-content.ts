/**
 * 홈 랜딩 콘텐츠 — 기존 홍보웹 site.shared/Features/HowItWorks 에서 이식.
 * 서비스 정체성·앱 스토어·기능·사용법. SSOT.
 */

export const SITE = {
  name: '바이브랩',
  nameEn: 'VibeLab',
  tagline: 'AI로 만든 작품을 공유하는 곳',
  description:
    '바이브코딩으로 만든 웹·앱을 세상에 보여주세요. 투표와 댓글로 소통하고, 오늘의 랭킹에 도전하세요. AI 시대의 메이커를 위한 쇼케이스 커뮤니티.',
} as const;

// 사업자 정보(전자상거래법 신원정보 표시) — 에이아이소프트 타 서비스와 일관.
export const BUSINESS = {
  company: '에이아이소프트',
  ceo: '박훈재',
  regNo: '411-18-92743',
  email: 'longpapa82@gmail.com',
} as const;

type StoreStatus = 'live' | 'coming-soon';
interface Store {
  url: string;
  status: StoreStatus;
}

// Android 가 출시되면 android.status 를 'live' 로, url 을 Play 링크로 바꾸면 전체 배지 전환.
export const STORES: { ios: Store; android: Store } = {
  ios: {
    url: 'https://apps.apple.com/app/id6841915325',
    status: 'live',
  },
  android: {
    url: 'https://play.google.com/store/apps/details?id=com.hoonjaepark.vibelab',
    status: 'live',
  },
};

export const HERO = {
  eyebrow: '바이브코딩 메이커 커뮤니티',
  title: ['AI로 만든 작품을,', '세상에 보여주세요'],
  sub: '코드 한 줄 몰라도 괜찮아요. 아이디어를 앱·웹으로 만들고, 여기서 공유하고 응원받으세요.',
} as const;

export type FeatureIcon = 'audience' | 'spark' | 'trophy' | 'layers';

export const FEATURES: { title: string; body: string; icon: FeatureIcon }[] = [
  {
    title: '서랍 속 작품에게 관객을',
    body: '혼자 보기 아까운 그 결과물 — 올리는 순간 메이커들의 피드에 떠요. 심사 없음, 대기 없음.',
    icon: 'audience',
  },
  {
    title: '첫 좋아요의 짜릿함',
    body: '내 작품에 좋아요가 꽂히는 순간. 댓글로 "어떤 스택으로 만드셨어요?"가 달리기 시작해요.',
    icon: 'spark',
  },
  {
    title: '오늘 밤 1위에 도전',
    body: '최신 작품에 가중치를 주는 랭킹이 매일 갱신돼요 — 어제의 1위도 오늘은 도전자예요.',
    icon: 'trophy',
  },
  {
    title: '쌓이는 메이커 포트폴리오',
    body: '작품·받은 좋아요·팔로워가 당신의 기록이 돼요. 링크 하나로 보여주는 메이커 정체성.',
    icon: 'layers',
  },
];

export const HOW_IT_WORKS = [
  {
    step: '01',
    title: '작품을 올려요',
    body: '스크린샷 + 링크 + 한 줄 소개. 심사도, 대기도 없이 바로 피드에 떠요.',
  },
  {
    step: '02',
    title: '반응이 와요',
    body: '좋아요 알림이 울리고, 댓글로 스택 질문이 달리고, 랭킹이 움직여요.',
  },
  {
    step: '03',
    title: '메이커가 돼요',
    body: '작품과 팔로워가 쌓여 나만의 포트폴리오가 완성돼요.',
  },
] as const;

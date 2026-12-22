import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // 모노레포 내부 패키지를 소스 직접 소비(dist 빌드 스텝 없음) — Next 가 TS 트랜스파일.
  transpilePackages: ['@vibelab/core', '@vibelab/ui-tokens'],
  experimental: {
    // 썸네일 업로드 서버액션 — 기본 1MB 로는 리사이즈 결과(+멀티파트 오버헤드)가 거절됨(H-03).
    // Vercel 요청 한도(기본 4.5MB) 아래로 설정. 클라 리사이즈가 통상 이보다 작게 만듦.
    serverActions: { bodySizeLimit: '4mb' },
  },
  images: {
    // Supabase storage 썸네일(public thumbnails 버킷) 외부 로드 허용.
    remotePatterns: [
      { protocol: 'https', hostname: 'ugnidrddovpsykhenczb.supabase.co' },
    ],
  },
  // 보안 응답 헤더(L-02) — 깨질 위험 없는 항목부터. 엄격 CSP(script/style nonce)는 배포 후 점진 적용.
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains; preload' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' }, // 클릭재킹 방어
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          // frame-ancestors = X-Frame-Options 의 CSP 현대판(iframe 임베드 차단)
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none';" },
        ],
      },
    ];
  },
};

export default nextConfig;

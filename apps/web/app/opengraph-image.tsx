import { ImageResponse } from 'next/og';

/**
 * 기본 OG 이미지 — 썸네일 없는 콘텐츠·홈 공유 시 기본 미리보기(M-12).
 * 코드로 생성(ImageResponse) → 별도 이미지 파일 불필요, 브랜드 일관성.
 * 쿨화이트 배경 + 인디고 악센트(앱 디자인 토큰 계승).
 */
export const runtime = 'edge';
export const alt = 'VibeLab — AI로 만든 작품을 공유하는 곳';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(135deg, #FCFCFD 0%, #EEF0FF 100%)',
          fontFamily: 'sans-serif',
          position: 'relative',
        }}
      >
        {/* 인디고 글로우 */}
        <div
          style={{
            position: 'absolute',
            top: -120,
            right: -80,
            width: 420,
            height: 420,
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(99,102,241,0.35), transparent 70%)',
            display: 'flex',
          }}
        />
        <div
          style={{
            fontSize: 110,
            fontWeight: 800,
            letterSpacing: '-0.04em',
            color: '#0B1220',
            display: 'flex',
          }}
        >
          Vibe<span style={{ color: '#6366F1', display: 'flex' }}>Lab</span>
        </div>
        <div
          style={{
            marginTop: 24,
            fontSize: 38,
            color: '#475069',
            fontWeight: 500,
            display: 'flex',
          }}
        >
          AI로 만든 작품을, 세상에 보여주세요
        </div>
      </div>
    ),
    { ...size },
  );
}

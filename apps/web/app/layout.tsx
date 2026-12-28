import type { Metadata } from 'next';
// @fontsource = 로컬 self-host 폰트(네트워크 의존 0). next/font/google 의 빌드타임
// Google Fonts 다운로드 간헐실패("Using fallback font") 근본 해결.
import '@fontsource/space-grotesk/500.css';
import '@fontsource/space-grotesk/600.css';
import '@fontsource/space-grotesk/700.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/700.css';
import './globals.css';
import { createClient } from '@/lib/supabase/server';
import { AuthProvider } from './providers';
import { NavBar } from '@/components/NavBar';
import { Analytics } from '@/components/Analytics';
import { SiteJsonLd } from '@/components/SiteJsonLd';

export const metadata: Metadata = {
  title: 'VibeLab',
  description: 'AI로 만든 작품을 공유하는 곳 — 웹에서도.',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // 서버 쿠키로 초기 유저 확정(getUser=토큰 검증) → Provider 초기값 주입(깜빡임 방지)
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <html lang="ko">
      <body>
        <SiteJsonLd />
        <div className="scroll-progress" aria-hidden />
        <AuthProvider initialUser={user}>
          <NavBar />
          {children}
        </AuthProvider>
        <Analytics />
      </body>
    </html>
  );
}

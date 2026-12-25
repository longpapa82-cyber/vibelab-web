/**
 * 서비스 소개 — 로그인 여부 무관 상시 접근. vibeLab 정체성·기능·사용법·앱설치.
 */
import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import { listPage } from '@vibelab/core/postService';
import { Landing } from '@/components/home/Landing';
import { Footer } from '@/components/home/Sections';
import { SITE } from '@/lib/site-content';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'VibeLab 소개 — AI로 만든 작품을 공유하는 곳',
  description: SITE.description,
  openGraph: {
    title: 'VibeLab 소개 — AI로 만든 작품을 공유하는 곳',
    description: SITE.description,
    type: 'website',
  },
};

export default async function AboutPage() {
  const db = await createClient();
  // 로그인 여부로 랜딩 CTA 분기(P0): 로그인 사용자에겐 '가입' 대신 '작품 올리기' 유도.
  const [{ items }, { data: { user } }] = await Promise.all([listPage(db), db.auth.getUser()]);
  return (
    <>
      <Landing posts={items} isAuthed={!!user} />
      <Footer />
    </>
  );
}

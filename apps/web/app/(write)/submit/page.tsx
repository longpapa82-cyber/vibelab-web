import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { SubmitForm } from './SubmitForm';

export const metadata: Metadata = {
  title: '작품 올리기 — VibeLab',
  robots: { index: false },
};

export default async function SubmitPage() {
  // 쓰기는 로그인 필수 — 서버에서 1차 가드(미들웨어·RLS 와 이중)
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect('/login?next=/submit');

  return (
    <>
      <main style={{ maxWidth: 640, margin: '0 auto', padding: 'var(--space-gutter)' }}>
        <p className="page-kicker">CREATE</p>
        <h1 className="page-heading">작품 올리기</h1>
        <SubmitForm />
      </main>
    </>
  );
}

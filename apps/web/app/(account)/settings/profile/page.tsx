/**
 * 프로필 편집 — 닉네임·소개·아바타. 로그인 필수.
 */
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { getMyProfile } from '@vibelab/core/profileService';
import { EditProfileForm } from './EditProfileForm';
import '../../../(auth)/auth.css';

export const metadata: Metadata = { title: '프로필 편집 — VibeLab', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function EditProfilePage() {
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect('/login?next=/settings/profile');
  const profile = await getMyProfile(db);

  return (
    <main style={{ maxWidth: 480, margin: '0 auto', padding: 'var(--space-gutter)' }}>
      <Link href="/settings" className="auth-back">
        ← 설정으로
      </Link>
      <h1 className="page-heading">프로필 편집</h1>
      <EditProfileForm
        initialNickname={profile?.nickname ?? ''}
        initialBio={profile?.bio ?? ''}
        initialAvatar={profile?.avatarUrl ?? null}
      />
    </main>
  );
}

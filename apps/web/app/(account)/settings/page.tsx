/**
 * 설정 — provider·랭킹알림·법적고지·계정삭제. 로그인 필수.
 */
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getMyProfile, getProvider } from '@vibelab/core/profileService';
import { isAdmin } from '@vibelab/core/adminService';
import { SettingsView } from './SettingsView';

export const metadata: Metadata = { title: '설정 — VibeLab', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect('/login?next=/settings');

  const [profile, provider, admin] = await Promise.all([
    getMyProfile(db),
    getProvider(db),
    isAdmin(db).catch(() => false), // admin-api 불가 시에도 설정페이지는 떠야 함(비관리자 취급)
  ]);

  return (
    <main style={{ maxWidth: 560, margin: '0 auto', padding: 'var(--space-gutter)' }}>
      <h1 className="page-heading">설정</h1>
      <SettingsView
        email={user.email ?? ''}
        provider={provider}
        rankNotify={profile?.rankNotify ?? true}
        isAdmin={admin}
      />
    </main>
  );
}

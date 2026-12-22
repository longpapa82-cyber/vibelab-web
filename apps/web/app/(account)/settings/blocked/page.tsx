/**
 * 차단 목록 — 내가 차단한 메이커 조회·해제. 로그인 필수. 설정에서 진입.
 */
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { listBlocked } from '@vibelab/core/moderationService';
import { BlockedList } from './BlockedList';

export const metadata: Metadata = { title: '차단 목록 — VibeLab', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function BlockedPage() {
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect('/login?next=/settings/blocked');

  const blocked = await listBlocked(db);

  return (
    <main style={{ maxWidth: 560, margin: '0 auto', padding: 'var(--space-gutter)' }}>
      <Link
        href="/settings"
        style={{ color: 'var(--color-ink-soft)', fontSize: '0.9rem', textDecoration: 'none' }}
      >
        ← 설정
      </Link>
      <h1 className="page-heading" style={{ marginTop: '0.5rem' }}>
        차단 목록
      </h1>
      <p style={{ color: 'var(--color-ink-soft)', margin: '0 0 1.5rem' }}>
        차단한 메이커의 작품·댓글은 보이지 않아요. 해제하면 다시 보여요.
      </p>
      <BlockedList initial={blocked} />
    </main>
  );
}

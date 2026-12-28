/**
 * /_health — Phase 0 스모크 검증 (Server Component).
 * 이 한 페이지가 DoD 4개를 동시 증명:
 *   FR-01 SSR 세션 인식 · NFR-01 쿠키 동작 · FR-04 core 주입 · NFR-03 조인 우회.
 */
import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import { listPage } from '@vibelab/core/postService';

export const dynamic = 'force-dynamic'; // 세션 의존 — 캐시 금지
// 스모크 검증 페이지 — 색인 제외(robots Disallow 외 noindex 심층방어, B3-L06).
export const metadata: Metadata = { robots: { index: false } };

export default async function Health() {
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  const { items } = await listPage(db); // anon 조인 우회(posts→profiles) 실증

  return (
    <main style={{ fontFamily: 'var(--font-mono)', padding: 24, lineHeight: 2 }}>
      <h1 style={{ fontFamily: 'var(--font-display)' }}>web-foundation health</h1>
      <p>session: {user ? `✅ ${user.id}` : '❌ anonymous'}</p>
      <p>
        anon join read: {items.length} posts ({items[0]?.maker ?? '—'})
      </p>
      <p style={{ color: 'var(--color-ink-faint)' }}>
        tokens: <span style={{ color: 'var(--color-accent)' }}>accent</span> ·{' '}
        <span style={{ color: 'var(--color-like)' }}>like</span>
      </p>
    </main>
  );
}

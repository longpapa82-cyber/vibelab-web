/**
 * 탐색 — 랭킹(daily/weekly/all) SSR 초기 + 탭 전환(CSR). Phase 1.
 */
import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import { listPage } from '@vibelab/core/postService';
import { ExploreTabs } from './ExploreTabs';

export const revalidate = 60;

export const metadata: Metadata = {
  title: '탐색 — VibeLab',
  description: '바이브코딩 인기 작품 랭킹. 오늘·이번 주·전체 인기작.',
};

export default async function ExplorePage() {
  const db = await createClient();
  const { items: latest } = await listPage(db); // 초기 탭 '최신' SSR(랭킹 미산출 대비 항상 채워짐)

  return (
    <>
      <main style={{ maxWidth: 1100, margin: '0 auto', padding: 'var(--space-gutter)' }}>
        <p className="page-kicker">DISCOVER</p>
        <h1 className="page-heading">탐색</h1>
        <ExploreTabs initialLatest={latest} />
      </main>
    </>
  );
}

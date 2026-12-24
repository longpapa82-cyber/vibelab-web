'use server';

/**
 * 서버 액션 — 공개 anon 읽기(세션 불요지만 server client 일관 처리).
 * react-query 없이 경량 무한스크롤·탭 전환.
 */
import { createClient } from '@/lib/supabase/server';
import { listPage, rankings, search, type PostPage } from '@vibelab/core/postService';
import type { Post } from '@vibelab/core/types';

export async function loadMorePosts(cursor: string | null): Promise<PostPage> {
  const db = await createClient();
  return listPage(db, cursor);
}

export async function fetchRankings(
  period: 'daily' | 'weekly' | 'monthly' | 'all',
): Promise<Post[]> {
  const db = await createClient();
  return rankings(db, period);
}

export async function searchPosts(term: string): Promise<Post[]> {
  const db = await createClient();
  return search(db, term);
}

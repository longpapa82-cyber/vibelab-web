import type { Metadata } from 'next';
import { FollowListView } from '../FollowListView';

export const metadata: Metadata = { title: '팔로워 — VibeLab', robots: { index: false } };

type Params = { params: Promise<{ id: string }> };

export default async function FollowersPage({ params }: Params) {
  const { id } = await params;
  return <FollowListView userId={id} kind="followers" />;
}

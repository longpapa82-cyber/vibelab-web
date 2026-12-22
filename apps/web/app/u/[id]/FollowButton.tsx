'use client';

/**
 * 팔로우 버튼 — 낙관적 토글 + 더블클릭 가드 + 비로그인 유도. 본인 프로필엔 미표시.
 */
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/app/providers';
import { toggleFollowAction } from '@/app/(write)/actions';

interface Props {
  targetId: string;
  initialFollowing: boolean;
}

export function FollowButton({ targetId, initialFollowing }: Props) {
  const router = useRouter();
  const { user } = useAuth();
  const [following, setFollowing] = useState(initialFollowing);
  const [pending, setPending] = useState(false);

  // 본인 프로필이면 버튼 숨김
  if (user?.id === targetId) return null;

  async function onClick() {
    if (!user) {
      router.push(`/login?next=/u/${targetId}`);
      return;
    }
    if (pending) return;
    const prev = following;
    setPending(true);
    setFollowing(!following);
    try {
      const res = await toggleFollowAction(targetId, prev);
      if (!res.ok) setFollowing(prev);
      else if (res.data) setFollowing(res.data.following);
    } catch {
      setFollowing(prev); // 전송 오류 시 롤백
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      aria-pressed={following}
      className={`follow-btn${following ? ' follow-btn-on' : ''}`}
    >
      {following ? '팔로잉' : '팔로우'}
    </button>
  );
}

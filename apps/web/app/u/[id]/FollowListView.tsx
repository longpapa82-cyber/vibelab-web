import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { listFollows } from '@vibelab/core/followService';
import { getProfileById } from '@vibelab/core/profileService';
import { EmptyState } from '@/components/EmptyState';
import './follow-list.css';

function initial(name: string): string {
  return (name.trim()[0] ?? '?').toUpperCase();
}

/** 팔로워/팔로잉 목록 — 공용. */
export async function FollowListView({
  userId,
  kind,
}: {
  userId: string;
  kind: 'followers' | 'following';
}) {
  const db = await createClient();
  const [users, profile] = await Promise.all([
    listFollows(db, userId, kind),
    getProfileById(db, userId),
  ]);
  const title = kind === 'followers' ? '팔로워' : '팔로잉';
  const name = profile?.nickname ?? '사용자';

  return (
    <main className="fl">
      <header className="fl-head">
        <Link href={`/u/${userId}`} className="fl-back">
          ← {name}
        </Link>
        <h1 className="fl-title">{title}</h1>
      </header>
      {users.length === 0 ? (
        <EmptyState
          icon={kind === 'followers' ? '👥' : '🔎'}
          text={
            kind === 'followers'
              ? '아직 팔로워가 없어요. 멋진 작품을 올려 메이커들을 만나보세요.'
              : '아직 팔로우한 메이커가 없어요. 마음에 드는 메이커를 팔로우해보세요.'
          }
          ctaLabel="작품 둘러보기"
          ctaHref="/explore"
        />
      ) : (
        <ul className="fl-list">
          {users.map((u) => (
            <li key={u.id}>
              <Link href={`/u/${u.id}`} className="fl-item">
                <span className="fl-avatar" aria-hidden>
                  {u.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={u.avatarUrl} alt="" width={40} height={40} />
                  ) : (
                    initial(u.nickname)
                  )}
                </span>
                <span className="fl-name">{u.nickname}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

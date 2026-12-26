import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { ORIGIN, APP_STORE_ID, FALLBACK_OG } from '@/lib/site';
import { getProfileById } from '@vibelab/core/profileService';
import { isFollowing } from '@vibelab/core/followService';
import { clip, safeUrl, safeJsonLd } from '@vibelab/core/seo';
import { PostGrid } from '@/components/PostCard';
import { FollowButton } from './FollowButton';
import { SmartAppBanner } from '@/components/SmartAppBanner';
import './profile.css';

export const revalidate = 60;

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const db = await createClient();
  const p = await getProfileById(db, id);
  if (!p) return { title: 'VibeLab' };

  const desc = clip(p.bio || `${p.nickname}님의 바이브코딩 작품 ${p.posts.length}개`);
  const ogImg = safeUrl(p.posts[0]?.img) ?? FALLBACK_OG; // 대표작 썸네일
  return {
    title: `${p.nickname} — VibeLab`,
    description: desc,
    openGraph: { title: p.nickname, description: desc, images: [ogImg], type: 'profile', url: `${ORIGIN}/u/${p.id}` },
    twitter: { card: 'summary_large_image', title: p.nickname, description: desc, images: [ogImg] },
    // iOS Smart App Banner(app-argument로 이 프로필 컨텍스트 전달). Android는 하단 SmartAppBanner가 처리.
    other: { 'apple-itunes-app': `app-id=${APP_STORE_ID}, app-argument=${ORIGIN}/u/${p.id}` },
    alternates: { canonical: `${ORIGIN}/u/${p.id}` },
  };
}

function initial(name: string): string {
  return (name.trim()[0] ?? '?').toUpperCase();
}

export default async function ProfilePage({ params }: Params) {
  const { id } = await params;
  const db = await createClient();
  const p = await getProfileById(db, id);
  if (!p) notFound();

  // viewer 오버레이 — 로그인 시 팔로우 여부(비로그인은 false)
  const following = await isFollowing(db, id);

  // ProfilePage + Person JSON-LD (safeJsonLd — <script> 데이터 컨텍스트 이스케이프)
  const jsonLd = safeJsonLd({
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    mainEntity: {
      '@type': 'Person',
      name: p.nickname,
      description: p.bio || undefined,
      url: `${ORIGIN}/u/${p.id}`,
    },
  });

  return (
    <main className="up">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />

      <header className="up-head">
        <span className="up-avatar" aria-hidden>
          {p.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.avatarUrl} alt="" width={72} height={72} />
          ) : (
            initial(p.nickname)
          )}
        </span>
        <div style={{ flex: 1 }}>
          <p className="up-kicker" aria-hidden>
            MAKER
          </p>
          <h1 className="up-name">{p.nickname}</h1>
          {p.bio ? <p className="up-bio">{p.bio}</p> : null}
          <div className="up-stats">
            <span className="up-stat">
              <b>{p.posts.length}</b> 작품
            </span>
            <Link href={`/u/${p.id}/followers`} className="up-stat up-stat-link">
              <b>{p.followerCount}</b> 팔로워
            </Link>
            <Link href={`/u/${p.id}/following`} className="up-stat up-stat-link">
              <b>{p.followingCount}</b> 팔로잉
            </Link>
          </div>
        </div>
        <FollowButton targetId={p.id} initialFollowing={following} />
      </header>

      {p.posts.length > 0 ? (
        <PostGrid posts={p.posts} />
      ) : (
        <p className="up-empty">아직 올린 작품이 없어요.</p>
      )}

      {/* 공유받은 모바일 방문자를 올바른 스토어로(iOS→App Store·Android→Play). */}
      <SmartAppBanner />
    </main>
  );
}

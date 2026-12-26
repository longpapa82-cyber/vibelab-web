import { cache } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { ORIGIN, FALLBACK_OG } from '@/lib/site';
import { getById, votedSet, savedSet, likedCommentSet } from '@vibelab/core/postService';
import { listComments } from '@vibelab/core/commentService';
import { clip, safeUrl, safeJsonLd } from '@vibelab/core/seo';
import { CommentsSection } from './CommentsSection';
import { PostActions } from './PostActions';
import { PostMenu } from './PostMenu';
import { SmartAppBanner } from '@/components/SmartAppBanner';
import { PostLinks } from './PostLinks';
import './post.css';
import './post-actions.css';
import './post-menu.css';

export const revalidate = 60; // ISR — 실시간성↔비용 균형(NFR-04)

type Params = { params: Promise<{ id: string }> };

// generateMetadata 와 PostPage 가 같은 요청에서 각각 getById 를 부르면 쿼리 2회.
// React cache() 로 요청 범위 메모이제이션 → 2번째 호출은 네트워크 없이 캐시 반환.
const getPostCached = cache((id: string) => createClient().then((db) => getById(db, id)));

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const post = await getPostCached(id);
  if (!post) return { title: 'VibeLab' };

  const desc = clip(post.tagline || `${post.maker}님이 바이브코딩으로 만든 작품`);
  const ogImg = safeUrl(post.img) ?? FALLBACK_OG;
  return {
    title: `${post.title} — VibeLab`,
    description: desc,
    openGraph: {
      title: post.title,
      description: desc,
      images: [ogImg],
      type: 'article',
      url: `${ORIGIN}/post/${post.id}`,
    },
    twitter: { card: 'summary_large_image', title: post.title, description: desc, images: [ogImg] },
    // iOS Smart App Banner — 설치자는 앱, 미설치자는 App Store(app-argument로 이 작품 컨텍스트 전달).
    // Android는 네이티브 meta 없음 → 하단 SmartAppBanner 컴포넌트가 UA 감지로 Play 분기.
    other: { 'apple-itunes-app': `app-id=6841915325, app-argument=${ORIGIN}/post/${post.id}` },
    alternates: { canonical: `${ORIGIN}/post/${post.id}` },
  };
}

export default async function PostPage({ params }: Params) {
  const { id } = await params;
  const db = await createClient();

  // 작품·댓글·세션을 병렬 조회(직렬 대기 제거 → 로딩 체감 개선)
  // getPostCached 로 generateMetadata 와 쿼리 공유(요청 범위 메모이제이션).
  const [post, comments, { data: { user } }] = await Promise.all([
    getPostCached(id),
    listComments(db, id),
    db.auth.getUser(),
  ]);
  if (!post) notFound(); // non-active/없음 → 404 (삭제·숨김 즉시 반영, 설계 C2)

  // UGC 링크 스킴 검증(javascript: 등 차단). app 작품은 iOS/Android 스토어 링크도.
  const linkHref = safeUrl(post.link);
  const iosHref = post.iosLink ? safeUrl(post.iosLink) : null;
  const androidHref = post.androidLink ? safeUrl(post.androidLink) : null;

  // viewer 오버레이 — 로그인 시 내 좋아요·저장 상태(비로그인은 조회 생략)
  let liked = false;
  let saved = false;
  let likedCommentIds: string[] = [];
  if (user) {
    const commentIds = comments.map((c) => c.id);
    // user.id 를 넘겨 각 함수 내부의 getUser() 원격 왕복 3회 제거(성능).
    const [voted, savedIds, likedComments] = await Promise.all([
      votedSet(db, [id], user.id),
      savedSet(db, [id], user.id),
      likedCommentSet(db, commentIds, user.id),
    ]);
    liked = voted.has(id);
    saved = savedIds.has(id);
    likedCommentIds = [...likedComments];
  }

  // JSON-LD: <script> 데이터 컨텍스트라 safeJsonLd 로 </script>·U+2028 방어.
  // (HTML 아님 — DOMPurify 부적합, 컨텍스트 이스케이프가 올바른 방어)
  const jsonLd = safeJsonLd({
    '@context': 'https://schema.org',
    '@type': 'CreativeWork',
    name: post.title,
    description: post.tagline || undefined,
    creator: { '@type': 'Person', name: post.maker, url: `${ORIGIN}/u/${post.authorId}` },
    url: `${ORIGIN}/post/${post.id}`,
    ...(safeUrl(post.img) ? { image: safeUrl(post.img) } : {}),
  });

  return (
    <main className="pd">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />

      <article className="pd-card">
        {post.img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="pd-hero" src={post.img} alt="" width={1200} height={630} />
        ) : null}
        <div className="pd-head">
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
            <span className="pd-type">{post.type}</span>
            <PostMenu postId={post.id} authorId={post.authorId} />
          </div>
          <h1 className="pd-title">{post.title}</h1>
          <Link href={`/u/${post.authorId}`} className="pd-maker">
            {post.maker}
          </Link>
        </div>
        {post.tagline ? <p className="pd-desc">{post.tagline}</p> : null}
        {post.tags.length > 0 ? (
          <ul className="pd-tags">
            {post.tags.map((t) => (
              <li key={t}>#{t}</li>
            ))}
          </ul>
        ) : null}
        <PostLinks
          type={post.type}
          webLink={linkHref}
          iosLink={iosHref}
          androidLink={androidHref}
        />
        <PostActions
          postId={post.id}
          title={post.title}
          initialVotes={post.votes}
          initialLiked={liked}
          initialSaved={saved}
        />
      </article>

      <section className="pd-comments" aria-label="댓글">
        <CommentsSection
          postId={post.id}
          initialComments={comments}
          likedIds={likedCommentIds}
        />
      </section>

      {/* 공유받은 모바일 방문자를 올바른 스토어로(iOS→App Store·Android→Play). 미설치자 유도. */}
      <SmartAppBanner />
    </main>
  );
}

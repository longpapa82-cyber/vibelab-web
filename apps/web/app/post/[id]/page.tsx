import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { ORIGIN, APP_STORE_ID, FALLBACK_OG } from '@/lib/site';
import { getById, votedSet, savedSet, likedCommentSet } from '@vibelab/core/postService';
import { listComments } from '@vibelab/core/commentService';
import { clip, safeUrl, safeJsonLd } from '@vibelab/core/seo';
import { CommentList } from './CommentList';
import { PostActions } from './PostActions';
import { CommentComposer } from './CommentComposer';
import { PostMenu } from './PostMenu';
import './post.css';
import './post-actions.css';
import './post-menu.css';

export const revalidate = 60; // ISR — 실시간성↔비용 균형(NFR-04)

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const db = await createClient();
  const post = await getById(db, id);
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
    other: { 'apple-itunes-app': `app-id=${APP_STORE_ID}` }, // Smart App Banner
    alternates: { canonical: `${ORIGIN}/post/${post.id}` },
  };
}

export default async function PostPage({ params }: Params) {
  const { id } = await params;
  const db = await createClient();
  const post = await getById(db, id);
  if (!post) notFound(); // non-active/없음 → 404 (삭제·숨김 즉시 반영, 설계 C2)

  const comments = await listComments(db, id);
  const linkHref = safeUrl(post.link); // UGC 링크 스킴 검증

  // viewer 오버레이 — 로그인 시 내 좋아요·저장 상태(비로그인은 조회 생략)
  const {
    data: { user },
  } = await db.auth.getUser();
  let liked = false;
  let saved = false;
  let likedCommentIds: string[] = [];
  if (user) {
    const commentIds = comments.map((c) => c.id);
    const [voted, savedIds, likedComments] = await Promise.all([
      votedSet(db, [id]),
      savedSet(db, [id]),
      likedCommentSet(db, commentIds),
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
        <div className="pd-cta">
          {linkHref ? (
            <a className="pd-btn" href={linkHref} target="_blank" rel="noopener noreferrer nofollow">
              작품 보러가기 ↗
            </a>
          ) : null}
        </div>
        <PostActions
          postId={post.id}
          initialVotes={post.votes}
          initialLiked={liked}
          initialSaved={saved}
        />
      </article>

      <section className="pd-comments" aria-label="댓글">
        <h2 className="pd-comments-title">댓글 {comments.length}</h2>
        <CommentComposer postId={post.id} />
        <CommentList comments={comments} postId={post.id} likedIds={likedCommentIds} />
      </section>
    </main>
  );
}

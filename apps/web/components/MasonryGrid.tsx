import Link from 'next/link';
import type { Post } from '@vibelab/core/types';
import './masonry.css';

function initial(name: string): string {
  return (name.trim()[0] ?? '?').toUpperCase();
}

const TRENDING = 250; // 앱: votes>250 트렌딩

/** 마소나리 타일 — 썸네일 원본 비율 유지(앱 ExploreGrid 감각). */
function Tile({ post, index }: { post: Post; index: number }) {
  return (
    <Link
      href={`/post/${post.id}`}
      className="mt"
      style={{ ['--i' as string]: Math.min(index, 12) }}
      aria-label={post.title}
    >
      <div className="mt-thumb">
        {post.img ? (
          // eslint-disable-next-line @next/next/no-img-element -- 원본 비율 유지 위해 aspect 미지정
          <img src={post.img} alt="" loading="lazy" />
        ) : (
          <div className="mt-ph" aria-hidden>
            {initial(post.title)}
          </div>
        )}
        <span className="mt-type">{post.type}</span>
        {post.votes > TRENDING ? <span className="mt-trend">🔥 트렌딩</span> : null}
      </div>
      <div className="mt-body">
        <h3 className="mt-title">{post.title}</h3>
        {post.tagline ? <p className="mt-tagline">{post.tagline}</p> : null}
        {post.tags.length > 0 ? (
          <div className="mt-tags">
            {post.tags.slice(0, 3).map((t) => (
              <span key={t} className="mt-tag">
                #{t}
              </span>
            ))}
          </div>
        ) : null}
        <div className="mt-meta">
          <span className="mt-maker">
            {post.makerImg ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="mt-avatar" src={post.makerImg} alt="" width={20} height={20} />
            ) : (
              <span className="mt-avatar" aria-hidden>
                {initial(post.maker)}
              </span>
            )}
            {post.maker}
          </span>
          <span className="mt-stats">
            <span>♥ {post.votes}</span>
            <span>💬 {post.comments}</span>
          </span>
        </div>
      </div>
    </Link>
  );
}

/** 마소나리 그리드 — CSS columns 로 썸네일 원본 비율 유지(Pinterest식). */
export function MasonryGrid({ posts }: { posts: Post[] }) {
  return (
    <div className="masonry">
      {posts.map((p, i) => (
        <Tile key={p.id} post={p} index={i} />
      ))}
    </div>
  );
}

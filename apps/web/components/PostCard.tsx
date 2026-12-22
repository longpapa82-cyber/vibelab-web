import Link from 'next/link';
import type { Post } from '@vibelab/core/types';
import './post-card.css';

function initial(name: string): string {
  return (name.trim()[0] ?? '?').toUpperCase();
}

export function PostCard({ post }: { post: Post }) {
  return (
    <Link href={`/post/${post.id}`} className="pc" aria-label={post.title}>
      <div className="pc-thumb">
        {post.img ? (
          // eslint-disable-next-line @next/next/no-img-element -- UGC 외부 썸네일, next/image remotePatterns 전환은 후속
          <img src={post.img} alt="" loading="lazy" width={640} height={400} />
        ) : (
          <div className="pc-ph" aria-hidden>
            {initial(post.title)}
          </div>
        )}
        <span className="pc-type">{post.type}</span>
      </div>
      <div className="pc-body">
        <h3 className="pc-title">{post.title}</h3>
        {post.tagline ? <p className="pc-tagline">{post.tagline}</p> : null}
        <div className="pc-meta">
          <span className="pc-maker">
            {post.makerImg ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="pc-avatar" src={post.makerImg} alt="" width={20} height={20} />
            ) : (
              <span className="pc-avatar" aria-hidden>
                {initial(post.maker)}
              </span>
            )}
            {post.maker}
          </span>
          <span className="pc-stats">
            <span aria-label={`좋아요 ${post.votes}`}>♥ {post.votes}</span>
            <span aria-label={`댓글 ${post.comments}`}>💬 {post.comments}</span>
          </span>
        </div>
      </div>
    </Link>
  );
}

export function PostGrid({ posts }: { posts: Post[] }) {
  return (
    <div className="pc-grid">
      {posts.map((p) => (
        <PostCard key={p.id} post={p} />
      ))}
    </div>
  );
}

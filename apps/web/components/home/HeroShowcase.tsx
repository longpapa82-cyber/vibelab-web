import type { Post } from '@vibelab/core/types';
import './hero-showcase.css';

/**
 * 히어로 배경 — 실제 작품 썸네일이 여러 열로 무한 스크롤(크리에이터 플랫폼 랜딩 패턴).
 * 텍스트 가독성은 상위 scrim 이 담당. 썸네일 없는 작품은 브랜드 그라데이션.
 */
function Thumb({ post }: { post: Post }) {
  const initial = (post.title.trim()[0] ?? '?').toUpperCase();
  return (
    <div className="hs-thumb" aria-hidden>
      {post.img ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={post.img} alt="" loading="lazy" />
      ) : (
        <div className="hs-ph">{initial}</div>
      )}
    </div>
  );
}

/** 배열을 n칸 회전(앞 n개를 뒤로). 열마다 다른 시작점을 주는 데 사용. */
function rotate<T>(arr: T[], n: number): T[] {
  if (arr.length === 0) return arr;
  const k = ((n % arr.length) + arr.length) % arr.length;
  return [...arr.slice(k), ...arr.slice(0, k)];
}

/**
 * 한 열 — 전체 작품 리스트를 통째로 스크롤(쪼개지 않음).
 * 끊김 없는 루프를 위해 2배 복제(CSS translateY(-50%) 에서 이음새 없이 반복).
 * 열을 쪼개지 않으므로 반복 주기 = 전체 작품 수(기존 열당 2~3개 → N개로 늘어남).
 */
function Column({ posts, className }: { posts: Post[]; className: string }) {
  if (posts.length === 0) return null;
  const loop = [...posts, ...posts]; // -50% 루프용 2배 복제
  return (
    <div className={`hs-col ${className}`} aria-hidden>
      {loop.map((p, i) => (
        <Thumb key={`${p.id}-${i}`} post={p} />
      ))}
    </div>
  );
}

/**
 * 히어로 배경 — 실제 작품 썸네일이 3열로 무한 스크롤.
 * 🔑 각 열이 "전체 작품 리스트"를 공유하되 시작 오프셋만 달리함(라운드로빈 분배 X).
 *    → 같은 순간 세 열엔 서로 다른 작품이 보이면서도, 각 열의 반복 주기가
 *      전체 길이로 길어져 "같은 작품 연속" 체감이 사라짐. (사용자 제안 반영)
 */
export function HeroShowcase({ posts }: { posts: Post[] }) {
  if (posts.length < 3) return null; // 작품 부족 시 미표시(그라데이션만)

  // 전체 리스트를 세 열이 공유 — 열마다 1/3 씩 시작점을 밀어 동시 노출이 안 겹치게.
  const third = Math.max(1, Math.round(posts.length / 3));
  const colA = posts;
  const colB = rotate(posts, third);
  const colC = rotate(posts, third * 2);

  return (
    <div className="hs" aria-hidden>
      <Column posts={colA} className="hs-col-a" />
      <Column posts={colB} className="hs-col-b" />
      <Column posts={colC} className="hs-col-c" />
    </div>
  );
}

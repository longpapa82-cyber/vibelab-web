import Link from 'next/link';
import type { Post } from '@vibelab/core/types';
import { MasonryGrid } from '@/components/MasonryGrid';
import { Hero } from './Hero';
import { Features, HowItWorks, FinalCTA } from './Sections';
import './sections.css';

/**
 * 서비스 랜딩 — 홈(비로그인)과 /about 에서 공유. 히어로(배경 작품 스크롤)·기능·사용법·쇼케이스·CTA.
 * posts: 히어로 배경 + 쇼케이스 그리드용 작품. 비면 그라데이션 폴백.
 */
export function Landing({ posts = [], isAuthed = false }: { posts?: Post[]; isAuthed?: boolean }) {
  const showcase = posts.slice(0, 8);
  return (
    <>
      <Hero posts={posts} isAuthed={isAuthed} />
      <Features />
      <HowItWorks />
      {showcase.length > 0 ? (
        <section id="showcase" className="sec" style={{ background: 'var(--color-bg)' }}>
          <div style={{ maxWidth: 1100, margin: '0 auto' }}>
            <h2 className="sec-title">지금 올라온 작품들</h2>
            <MasonryGrid posts={showcase} />
            <div style={{ textAlign: 'center', marginTop: '2rem' }}>
              <Link href="/explore" className="land-more">
                더 많은 작품 둘러보기 →
              </Link>
            </div>
          </div>
        </section>
      ) : null}
      <FinalCTA isAuthed={isAuthed} />
    </>
  );
}

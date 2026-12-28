import type { Metadata } from 'next';
import { SearchBox } from './SearchBox';

export const metadata: Metadata = {
  title: '검색 — VibeLab',
  description: '바이브코딩 작품을 제목·태그로 검색하세요.',
  robots: { index: false }, // 검색 결과 페이지는 색인 제외
};

// JSON-LD SearchAction(/search?q=) 및 공유 링크의 q 파라미터를 초기 검색어로 전달(B3-L04).
export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const initialTerm = typeof q === 'string' ? q.slice(0, 100) : '';
  return (
    <>
      <main style={{ maxWidth: 1100, margin: '0 auto', padding: 'var(--space-gutter)' }}>
        <h1 className="page-heading">검색</h1>
        <SearchBox initialTerm={initialTerm} />
      </main>
    </>
  );
}

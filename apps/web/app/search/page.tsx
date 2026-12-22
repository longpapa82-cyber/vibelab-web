import type { Metadata } from 'next';
import { SearchBox } from './SearchBox';

export const metadata: Metadata = {
  title: '검색 — VibeLab',
  description: '바이브코딩 작품을 제목·태그로 검색하세요.',
  robots: { index: false }, // 검색 결과 페이지는 색인 제외
};

export default function SearchPage() {
  return (
    <>
      <main style={{ maxWidth: 1100, margin: '0 auto', padding: 'var(--space-gutter)' }}>
        <h1 className="page-heading">검색</h1>
        <SearchBox />
      </main>
    </>
  );
}

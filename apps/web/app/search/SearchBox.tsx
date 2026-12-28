'use client';

import { useState, useRef, useEffect } from 'react';
import type { Post } from '@vibelab/core/types';
import { searchPosts } from '@/app/actions';
import { MasonryGrid } from '@/components/MasonryGrid';
import { EmptyState } from '@/components/EmptyState';
import './search.css';

export function SearchBox({ initialTerm = '' }: { initialTerm?: string }) {
  const [term, setTerm] = useState(initialTerm);
  const [results, setResults] = useState<Post[] | null>(null);
  const [loading, setLoading] = useState(false);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  // 요청 순번 — 늦게 도착한 낡은 응답이 최신 결과를 덮어쓰는 레이스 방지(M-07).
  const seq = useRef(0);

  // unmount 시 예약된 디바운스 정리(M-07: 메모리/상태 누수 방지)
  useEffect(() => {
    return () => {
      if (debounce.current) clearTimeout(debounce.current);
      seq.current++; // 진행 중 응답 무효화
    };
  }, []);

  // 초기 검색어(JSON-LD SearchAction /search?q= 또는 공유 링크)가 있으면 마운트 시 1회 자동 검색(B3-L04).
  useEffect(() => {
    const q = initialTerm.trim();
    if (!q) return;
    const mySeq = ++seq.current;
    setLoading(true);
    searchPosts(q)
      .then((data) => { if (mySeq === seq.current) setResults(data); })
      .finally(() => { if (mySeq === seq.current) setLoading(false); });
    // initialTerm 은 서버 전달 1회 값 — 재검색은 사용자 입력(onChange)이 담당.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function onChange(value: string) {
    setTerm(value);
    if (debounce.current) clearTimeout(debounce.current);
    const q = value.trim();
    if (!q) {
      seq.current++; // 입력 비움 → 진행 중 응답 무효화(이전 결과 재등장 방지)
      setResults(null);
      setLoading(false);
      return;
    }
    debounce.current = setTimeout(async () => {
      const mySeq = ++seq.current; // 이 요청의 순번
      setLoading(true);
      try {
        const data = await searchPosts(q);
        if (mySeq === seq.current) setResults(data); // 최신 요청만 반영(stale 폐기)
      } finally {
        if (mySeq === seq.current) setLoading(false);
      }
    }, 300); // 디바운스
  }

  return (
    <>
      <input
        className="sb-input"
        type="search"
        inputMode="search"
        placeholder="제목·설명·태그로 검색"
        value={term}
        onChange={(e) => onChange(e.target.value)}
        aria-label="작품 검색"
        autoFocus
      />
      {loading ? (
        <div className="loading-state">
          <span className="loading-spinner" aria-hidden />
          검색 중…
        </div>
      ) : results === null ? (
        <EmptyState icon="🔍" text="제목·설명·태그로 작품을 검색해보세요." />
      ) : results.length === 0 ? (
        <EmptyState icon="🔍" text={`"${term}" 검색 결과가 없어요. 다른 키워드로 찾아보세요.`} />
      ) : (
        <>
          <p className="sb-status">{results.length}개 결과</p>
          <MasonryGrid posts={results} />
        </>
      )}
    </>
  );
}

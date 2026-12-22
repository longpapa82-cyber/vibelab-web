'use client';

/**
 * 시각 파생 표시값 — 클라이언트 전용(NFR-02).
 * createdAt → 상대시각("3h"/"45m"/"2d"). Date.now() 를 서버에서 쓰면 SSR↔클라 hydration
 * 불일치가 나므로, 마운트 후 클라에서만 계산. 앱 postService.ts agoFrom 계승.
 */
import { useEffect, useState } from 'react';

export function agoFrom(createdAt: string): string {
  const hours = (Date.now() - new Date(createdAt).getTime()) / 3_600_000;
  if (hours < 1) return `${Math.max(0, Math.round(hours * 60))}m`;
  if (hours < 24) return `${Math.round(hours)}h`;
  return `${Math.round(hours / 24)}d`;
}

/** 마운트 후에만 상대시각 반환(서버 렌더 시 빈 문자열 → hydration mismatch 없음). */
export function useAgo(createdAt: string): string {
  const [ago, setAgo] = useState('');
  useEffect(() => {
    setAgo(agoFrom(createdAt));
  }, [createdAt]);
  return ago;
}

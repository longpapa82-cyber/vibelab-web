'use client';

/**
 * 작품 상호작용 — 좋아요·저장 (낙관적 업데이트 + 더블클릭 가드 + 비로그인 유도).
 */
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/app/providers';
import { toggleLikeAction, toggleSaveAction } from '@/app/(write)/actions';
import './post-actions.css';

interface Props {
  postId: string;
  title: string;
  initialVotes: number;
  initialLiked: boolean;
  initialSaved: boolean;
}

export function PostActions({ postId, title, initialVotes, initialLiked, initialSaved }: Props) {
  const router = useRouter();
  const { user } = useAuth();
  const [liked, setLiked] = useState(initialLiked);
  const [votes, setVotes] = useState(initialVotes);
  const [saved, setSaved] = useState(initialSaved);
  const [likePending, setLikePending] = useState(false);
  const [savePending, setSavePending] = useState(false);
  const [copied, setCopied] = useState(false);

  // 공유 — 모바일은 네이티브 공유 시트(navigator.share), 데스크톱은 링크 복사 폴백.
  // 작품 페이지 URL(/post/{id})은 OG 카드 완비 → 공유받은 사람이 미리보기+앱유도로 유입(바이럴 루프).
  async function onShare() {
    const url = `${window.location.origin}/post/${postId}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `${title} — VibeLab`, url });
        return;
      } catch {
        /* 사용자 취소/미지원 — 복사 폴백으로 */
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* 클립보드 불가 환경 — 조용히 무시 */
    }
  }

  function requireLogin(): boolean {
    if (!user) {
      router.push(`/login?next=/post/${postId}`);
      return false;
    }
    return true;
  }

  async function onLike() {
    if (!requireLogin() || likePending) return;
    const prev = { liked, votes };
    setLikePending(true);
    setLiked(!liked);
    setVotes(votes + (liked ? -1 : 1));
    try {
      const res = await toggleLikeAction(postId, prev.liked);
      if (!res.ok) {
        setLiked(prev.liked);
        setVotes(prev.votes);
      }
    } catch {
      setLiked(prev.liked); // 전송 오류(네트워크/서버) 시에도 롤백
      setVotes(prev.votes);
    } finally {
      setLikePending(false);
    }
  }

  async function onSave() {
    if (!requireLogin() || savePending) return;
    const prev = saved;
    setSavePending(true);
    setSaved(!saved);
    try {
      const res = await toggleSaveAction(postId, prev);
      if (!res.ok) setSaved(prev);
    } catch {
      setSaved(prev); // 전송 오류 시 롤백
    } finally {
      setSavePending(false);
    }
  }

  return (
    <div className="pa">
      <button
        type="button"
        className={`pa-btn${liked ? ' pa-liked' : ''}`}
        onClick={onLike}
        disabled={likePending}
        aria-pressed={liked}
      >
        <span className="pa-heart" aria-hidden>
          ♥
        </span>
        <span>{votes}</span>
      </button>
      <button
        type="button"
        className={`pa-btn${saved ? ' pa-saved' : ''}`}
        onClick={onSave}
        disabled={savePending}
        aria-pressed={saved}
      >
        {saved ? '★ 저장됨' : '☆ 저장'}
      </button>
      <button type="button" className="pa-btn" onClick={onShare}>
        {copied ? '✓ 링크 복사됨' : '↗ 공유'}
      </button>
    </div>
  );
}

'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/app/providers';
import './nav.css';

// 전체화면 폼 페이지는 GNB 숨김(나머지 모든 페이지는 노출).
const HIDDEN_PREFIXES = ['/login', '/signup', '/consent'];
// nav.css 의 햄버거 분기점과 동일(> 870px = 데스크톱).
const DESKTOP_MIN = 871;

/** 상단 네비 — 데스크톱 전체링크 / 모바일 햄버거 드롭다운. 루트 레이아웃 1회 배치. */
export function NavBar() {
  const { user } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  // 창을 데스크톱 폭으로 키우면 열린 모바일 패널 상태를 닫는다(CSS·JS 동기화).
  // CSS 미디어쿼리는 패널을 시각적으로 숨기지만, open state 가 남으면 포커스/접근성 잔존 → 함께 해제.
  useEffect(() => {
    if (!open) return;
    const mq = window.matchMedia(`(min-width: ${DESKTOP_MIN}px)`);
    if (mq.matches) {
      setOpen(false);
      return;
    }
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) setOpen(false);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [open]);

  if (HIDDEN_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + '/'))) {
    return null;
  }

  const close = () => setOpen(false);

  // 로그아웃 — 클라이언트에서 처리(서버액션 폼의 액션ID 불일치 UnrecognizedActionError 방지).
  // browser client 가 쿠키 세션 클리어 → onAuthStateChange 로 UI 즉시 반영 + 서버 재검증.
  async function onSignOut() {
    close();
    // supabase 클라이언트를 로그아웃 시점에만 dynamic import(초기 번들에서 분리 — 성능).
    const { createClient } = await import('@/lib/supabase/client');
    const supabase = createClient();
    await supabase.auth.signOut({ scope: 'local' });
    router.push('/');
    router.refresh();
  }

  // 공통 링크(소개/탐색/검색) + 로그인 상태별
  const publicLinks = (
    <>
      <Link href="/about" onClick={close}>
        소개
      </Link>
      <Link href="/explore" onClick={close}>
        탐색
      </Link>
      <Link href="/search" onClick={close}>
        검색
      </Link>
    </>
  );

  const authedLinks = user ? (
    <>
      <Link href="/activity" onClick={close}>
        활동
      </Link>
      <Link href="/saved" onClick={close}>
        저장
      </Link>
      <Link href="/submit" onClick={close}>
        작품 올리기
      </Link>
      <Link href={`/u/${user.id}`} onClick={close}>
        내 프로필
      </Link>
      <Link href="/settings" onClick={close}>
        설정
      </Link>
      <button type="button" className="nav-signout" onClick={onSignOut}>
        로그아웃
      </button>
    </>
  ) : (
    <>
      <Link href="/login" className="nav-login" onClick={close}>
        로그인
      </Link>
      <Link className="nav-cta" href="/signup" onClick={close}>
        가입하기
      </Link>
    </>
  );

  return (
    <nav className="nav" aria-label="메인 내비게이션">
      <div className="nav-inner">
        <Link href="/" className="nav-brand" onClick={close}>
          VibeLab
        </Link>

        {/* 데스크톱 — 전체 링크 */}
        <div className="nav-links nav-desktop">{publicLinks}</div>
        <div className="nav-links nav-desktop nav-right">{authedLinks}</div>

        {/* 모바일 — 햄버거 */}
        <button
          type="button"
          className="nav-burger"
          aria-label={open ? '메뉴 닫기' : '메뉴 열기'}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          <span className={`nav-burger-icon${open ? ' nav-burger-open' : ''}`} aria-hidden>
            <span />
            <span />
            <span />
          </span>
        </button>
      </div>

      {/* 모바일 드롭다운 패널 */}
      {open ? (
        <div className="nav-panel">
          {publicLinks}
          <hr className="nav-panel-div" />
          {authedLinks}
        </div>
      ) : null}
    </nav>
  );
}

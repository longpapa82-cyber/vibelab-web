import { useEffect } from 'react';

/**
 * E3 커서 스포트라이트 — 컨테이너 기준 커서 좌표를 --mx/--my(px)로 주입.
 * CSS radial-gradient가 커서를 따라다니는 광원 연출(2026 cursor-reactive).
 * useTilt와 동일 패턴: pointermove만, fine-pointer 한정, 이탈 시 화면 밖으로.
 */
export function useSpotlight(ref: React.RefObject<HTMLElement>): void {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - r.left}px`);
      el.style.setProperty('--my', `${e.clientY - r.top}px`);
    };
    const reset = () => {
      el.style.setProperty('--mx', '-9999px');
      el.style.setProperty('--my', '-9999px');
    };
    reset();
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', reset);
    return () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', reset);
    };
  }, [ref]);
}

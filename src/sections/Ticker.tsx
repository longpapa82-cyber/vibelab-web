import './ticker.css';

/**
 * E7 벨트 티커 — 섹션 전환 리듬용 얇은 잉크 밴드.
 * 바이브 코더의 루프(SHIP→VOTE→RANK→REPEAT)를 모노 타이포로 무한 흐름.
 * 유일하게 허용된 마퀴 1곳(elevation 계획). reduced-motion 시 정지 정렬.
 */
const PHRASE = 'SHIP → VOTE → RANK → REPEAT';

export function Ticker() {
  const row = Array.from({ length: 6 }, (_, i) => (
    <span key={i} className="tk-item">{PHRASE}<span className="tk-spark" aria-hidden> ✦ </span></span>
  ));
  return (
    <div className="ticker" aria-label={PHRASE}>
      <div className="tk-track" aria-hidden>{row}{row}</div>
    </div>
  );
}

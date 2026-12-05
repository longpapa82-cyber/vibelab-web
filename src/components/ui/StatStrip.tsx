import { useCountUp } from '../../hooks/useCountUp';
import './stat-strip.css';

/**
 * 통계 스트립 — 스크롤 진입 시 숫자 카운트업.
 * ⚠️ 출시 전이라 DAU·작품수 등 미검증 지표 금지(가짜 정밀도 금지, LAUNCH-MASTER-PLAN 원칙).
 * 구조적·검증 가능한 사실만: 3단계 / 무료 / 2가지(스샷+링크).
 */

interface Stat {
  target: number;
  prefix?: string;
  suffix: string;
  label: string;
}

// ⚠️ 사실 검증 완료(postService.ts): 심사 없음·댓글 2배 가중·무료는 실제 코드/정책 기반.
const STATS: Stat[] = [
  { target: 1, suffix: '분', label: '스크린샷 + 링크면 등록 끝' },
  { target: 2, suffix: '배', label: '댓글은 투표의 2배로 랭킹 반영' },
  { target: 0, prefix: '₩', suffix: '', label: '등록·투표·댓글 핵심 기능 무료' },
];

function StatItem({ stat }: { stat: Stat }) {
  const [ref, value] = useCountUp(stat.target);
  return (
    <div className="stat-item">
      <span className="stat-num" ref={ref}>
        {stat.prefix ?? ''}{value}
        {stat.suffix && <span className="stat-suffix">{stat.suffix}</span>}
      </span>
      <span className="stat-label">{stat.label}</span>
    </div>
  );
}

export function StatStrip() {
  return (
    <div className="stat-strip">
      {STATS.map((s) => (
        <StatItem key={s.label} stat={s} />
      ))}
    </div>
  );
}

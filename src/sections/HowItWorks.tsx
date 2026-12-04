import { Section } from '../components/ui/Section';
import { Reveal } from '../components/ui/Reveal';
import { StatStrip } from '../components/ui/StatStrip';
import { Icon, type IconName } from '../components/ui/Icon';
import './how-it-works.css';

const STEPS: { n: string; title: string; desc: string; icon: IconName }[] = [
  { n: '01', title: '만들고', desc: 'Cursor든 Claude든 v0든 — 밤새 몰입해서 만든 그 결과물이면 충분해요.', icon: 'sparkle' },
  { n: '02', title: '1분 안에 올리고', desc: '스크린샷 + 링크 + 한 줄 소개. 심사도, 대기도 없이 바로 피드에 떠요.', icon: 'upload' },
  { n: '03', title: '▲이 올라가는 걸 봐요', desc: '투표 알림이 울리고, 댓글로 스택 질문이 달리고, 랭킹이 움직여요.', icon: 'vote' },
];

/**
 * HowItWorks — 3단계 플로우. 각 단계에 아이콘 비주얼 + 번호 배지 + 연결 화살표로
 * 사용 흐름을 시각화한다. 스크롤 진입 시 순차 등장(Reveal delay).
 * ⚠️ 이미지 에셋 없이 아이콘 기반 — 누락 자산 404 회피.
 */
export function HowItWorks() {
  return (
    <Section id="how" eyebrow="HOW IT WORKS" title="만들었다면, 보여줄 차례">
      <ol className="how-grid">
        {STEPS.map((s, i) => (
          <Reveal key={s.n} delay={i * 140}>
            <li className="how-step" data-n={s.n}>
              <div className="how-media">
                <span className="how-media-icon" aria-hidden><Icon name={s.icon} size={40} /></span>
                <span className="how-num">{s.n}</span>
              </div>
              <h3 className="how-step-title">{s.title}</h3>
              <p className="how-step-desc">{s.desc}</p>
              {i < STEPS.length - 1 && (
                <span className="how-arrow" aria-hidden>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                    strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 12h14M13 6l6 6-6 6" />
                  </svg>
                </span>
              )}
            </li>
          </Reveal>
        ))}
      </ol>
      <Reveal delay={200}>
        <StatStrip />
      </Reveal>
    </Section>
  );
}

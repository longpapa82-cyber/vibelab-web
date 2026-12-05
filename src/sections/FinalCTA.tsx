import { Section } from '../components/ui/Section';
import { Reveal } from '../components/ui/Reveal';
import { StoreCTA } from '../components/ui/StoreCTA';
import './final-cta.css';

/** FinalCTA — 마지막 다운로드 유도. 앱 ink 패널 + accent 포인트(절제). 떠다니는 장식 제거. */
export function FinalCTA() {
  return (
    <Section id="download" tone="dark">
      <Reveal>
        <div className="final-inner">
          <span className="final-eyebrow">YOUR TURN</span>
          <h2 className="final-title">오늘의 랭킹은<br />아직 비어 있어요</h2>
          <p className="final-sub">첫 번째 메이커들이 이 커뮤니티의 기준을 만들어요. 서랍 속 작품과 함께 합류하세요 — 등록·투표·댓글 등 핵심 기능은 무료.</p>
          <div className="final-cta">
            <StoreCTA />
          </div>
        </div>
      </Reveal>
    </Section>
  );
}

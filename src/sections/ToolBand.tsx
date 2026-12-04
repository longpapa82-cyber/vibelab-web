import { Reveal } from '../components/ui/Reveal';
import './tool-band.css';

// 바이브코딩 툴 — 앱 Description의 "Cursor·Lovable·v0·Replit…" 반영.
const TOOLS = ['Cursor', 'Lovable', 'v0', 'Replit', 'Bolt', 'Claude', 'Windsurf', 'Figma Make'];

/**
 * ToolBand — "무엇으로 만들었든 상관없어요" 밴드.
 * 앱의 핵심 약속(어떤 바이브코딩 툴이든 등록 가능)을 로고풍 칩으로 강조.
 * 좌우 마퀴로 가로 공간을 채우고 "중립적 플랫폼"임을 전달.
 */
export function ToolBand() {
  return (
    <section id="tools" className="tool-band" aria-label="지원하는 바이브코딩 툴">
      <Reveal>
        <p className="tool-band-eyebrow">BUILT WITH ANYTHING</p>
        <h2 className="tool-band-title">무엇으로 만들었든, 바이브랩에서 보여주세요</h2>
      </Reveal>
      <ul className="tool-chips">
        {TOOLS.map((t) => (
          <li key={t} className="tool-chip">{t}</li>
        ))}
      </ul>
    </section>
  );
}

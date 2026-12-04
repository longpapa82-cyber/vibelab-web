import { useHashRoute } from './hooks/useHashRoute';
import { useEmbedMode } from './hooks/useEmbedMode';
import { useSectionTint } from './hooks/useSectionTint';
import { Nav } from './components/ui/Nav';
import { Hero } from './sections/Hero';
import { Ticker } from './sections/Ticker';
import { Showcase } from './sections/Showcase';
import { ToolBand } from './sections/ToolBand';
import { HowItWorks } from './sections/HowItWorks';
import { Features } from './sections/Features';
import { FAQ } from './sections/FAQ';
import { FinalCTA } from './sections/FinalCTA';
import { Footer } from './components/ui/Footer';
import { PrivacyPage } from './pages/PrivacyPage';
import { TermsPage } from './pages/TermsPage';
import { AccountDeletionPage } from './pages/AccountDeletionPage';
import './styles/global.css';

/**
 * 앱 셸 — 홈(랜딩) + 법리 3종(#privacy·#terms·#account-deletion) 해시 라우팅.
 * 정적 호스팅(GitHub Pages)이라 서버 라우팅 없이 SPA 내에서 렌더.
 * 단일 전환 목표: App Store 다운로드. 수익화 섹션(가격) 없음 — 무료 커뮤니티 포지셔닝.
 */
const HOME_SECTIONS = ['hero', 'showcase', 'tools', 'how', 'features', 'faq'];

export default function App() {
  const route = useHashRoute();
  // 앱 인앱 브라우저(#privacy?embed=1)면 홍보 크롬(GNB·Footer) 숨김.
  const embed = useEmbedMode();
  // 홈 섹션 톤 변주. 법리 페이지에선 섹션이 없어 no-op.
  useSectionTint(HOME_SECTIONS);

  if (route === 'privacy') return <PrivacyPage showChrome={!embed} />;
  if (route === 'terms') return <TermsPage showChrome={!embed} />;
  if (route === 'account-deletion') return <AccountDeletionPage showChrome={!embed} />;

  return (
    <>
      <a className="skip-link" href="#main">본문 바로가기</a>
      <Nav />
      <main id="main">
        <Hero />
        <Ticker />
        <Showcase />
        <ToolBand />
        <HowItWorks />
        <Features />
        <FAQ />
        <FinalCTA />
      </main>
      <Footer />
    </>
  );
}

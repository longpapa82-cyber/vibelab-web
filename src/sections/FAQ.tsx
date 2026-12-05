import { Section } from '../components/ui/Section';
import { Reveal } from '../components/ui/Reveal';
import './faq.css';

const ITEMS = [
  {
    q: '어떤 툴로 만든 작품이든 올릴 수 있나요?',
    a: 'Cursor·Lovable·v0·Replit… 무엇으로 만들었든 상관없어요. 바이브코딩으로 만든 웹·앱이면 스크린샷과 링크만으로 등록할 수 있어요.',
  },
  {
    q: '무료인가요?',
    a: '네. 작품 등록·투표·댓글·탐색·랭킹 같은 핵심 기능은 무료예요. 바이브랩은 커뮤니티를 함께 키우는 공간이라, 참여에는 비용을 받지 않아요. (정책 변경 시 앱 내 공지로 사전 안내합니다.)',
  },
  {
    q: 'Android에서도 쓸 수 있나요?',
    a: '먼저 iOS(App Store)로 출시해요. Android 버전은 iOS가 안정화된 뒤 이어서 준비할 예정이에요.',
  },
  {
    q: '건강한 커뮤니티를 어떻게 지키나요?',
    a: '신고·차단 기능으로 모두가 편하게 창작하고 공유할 수 있는 공간을 함께 지켜요. 부적절한 게시물은 검토 후 조치돼요.',
  },
  {
    q: '계정과 데이터를 삭제할 수 있나요?',
    a: '네. 앱 안에서 언제든 계정과 데이터 삭제를 요청할 수 있어요. 처리 방식은 하단의 계정·데이터 삭제 안내와 개인정보처리방침을 참고하세요.',
  },
];

/** FAQ — 시맨틱 <details>/<summary> 아코디언. 첫 항목 기본 열림. */
export function FAQ() {
  return (
    <Section id="faq" eyebrow="FAQ" title="궁금한 점이 있으신가요?">
      <div className="faq-list">
        {ITEMS.map((item, i) => (
          <Reveal key={item.q} delay={i * 60} as="div">
            <details className="faq-item" open={i === 0}>
              <summary className="faq-q">{item.q}</summary>
              {/* grid-rows 0fr→1fr 트릭으로 부드럽게 펼침(HQ-2) */}
              <div className="faq-a-wrap">
                <p className="faq-a">{item.a}</p>
              </div>
            </details>
          </Reveal>
        ))}
      </div>
    </Section>
  );
}

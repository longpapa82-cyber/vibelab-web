import type { LegalDoc as LegalDocType } from '@vibelab/core/legal';
import { Footer } from '@/components/home/Sections';
import './legal.css';

/** 법적 문서 렌더 — 약관/개인정보 공용. 섹션별 제목+본문(줄바꿈 보존). */
export function LegalDoc({ doc }: { doc: LegalDocType }) {
  return (
    <>
      <main className="legal">
        <h1 className="legal-title">{doc.title}</h1>
        <p className="legal-updated">최종 수정: {doc.updated}</p>
        {doc.sections.map((s) => (
          <section key={s.h} className="legal-sec">
            <h2 className="legal-h">{s.h}</h2>
            <p className="legal-body">{s.body}</p>
          </section>
        ))}
      </main>
      <Footer />
    </>
  );
}

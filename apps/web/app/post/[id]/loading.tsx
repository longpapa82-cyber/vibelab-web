/**
 * 상세 로딩 스켈레톤 — 카드 탭 즉시 표시(SSR 대기 중 빈 화면 방지, 체감 속도 개선).
 */
export default function Loading() {
  return (
    <main className="pd" aria-busy="true" aria-label="불러오는 중">
      <div className="pd-card">
        <div className="pd-skel pd-skel-hero" />
        <div className="pd-head">
          <div className="pd-skel pd-skel-line" style={{ width: '40%', height: 20 }} />
          <div className="pd-skel pd-skel-line" style={{ width: '70%', height: 28, marginTop: 12 }} />
          <div className="pd-skel pd-skel-line" style={{ width: '90%', height: 16, marginTop: 16 }} />
          <div className="pd-skel pd-skel-line" style={{ width: '60%', height: 16, marginTop: 8 }} />
        </div>
      </div>
    </main>
  );
}

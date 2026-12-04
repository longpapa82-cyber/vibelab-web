import { LegalPage } from './LegalPage';
import { COMPANY } from '../constants/site.shared.mjs';

/**
 * 계정·데이터 삭제 안내 — vibelab-legal/delete-account.html 이식.
 * 스토어 필수 지원 URL(Apple 5.1.1(v)). 앱 delete-account Edge Function 연계.
 * ⚠️ 출시 시점 수익화 0 → 구독 해지 섹션 없음(무료 커뮤니티). 원본 소스와 일치.
 */
export function AccountDeletionPage({ showChrome = true }: { showChrome?: boolean }) {
  return (
    <LegalPage title="계정 및 데이터 삭제 요청 안내" showChrome={showChrome}>
      <p>바이브랩(VibeLab, 이하 &quot;서비스&quot;)은 이용자가 자신의 계정과 관련 데이터의 삭제를 요청할 수 있는 방법을 제공합니다. 이 페이지는 삭제 요청 절차와 삭제·보관되는 데이터 유형을 안내합니다.</p>

      <h2>삭제 요청 방법</h2>
      <p><strong>방법 1 — 앱 내에서 직접 삭제 (권장, 즉시 처리):</strong></p>
      <ol>
        <li>바이브랩 앱에 로그인합니다.</li>
        <li>하단 탭에서 <strong>프로필(You)</strong> 화면으로 이동합니다.</li>
        <li>화면 하단의 <strong>&quot;계정 삭제&quot;</strong>를 누르고, 안내에 따라 확인을 완료합니다.</li>
        <li>확인 즉시 계정과 관련 데이터가 서버에서 영구 삭제되며, 삭제는 되돌릴 수 없습니다.</li>
      </ol>
      <p><strong>방법 2 — 이메일 요청:</strong> 앱을 이용할 수 없는 경우, 가입할 때 사용한 이메일 주소로 아래 주소에 <strong>&quot;계정 삭제 요청&quot;</strong> 제목의 메일을 보내 주세요. 본인 확인(가입 이메일과 발신 이메일 일치) 후 삭제하고 결과를 회신드립니다.</p>
      <p>삭제 요청 이메일 주소: <strong><a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a></strong></p>
      <blockquote className="legal-callout">앱 내 삭제는 즉시 처리됩니다. 이메일 요청은 접수 및 본인 확인 후 영업일 기준 합리적인 기간(통상 30일 이내)에 완료합니다.</blockquote>

      <h2>삭제되는 데이터</h2>
      <p>계정 삭제 시 다음 데이터가 삭제됩니다. (연동 데이터는 계정 삭제와 함께 연쇄 삭제됩니다.)</p>
      <ul>
        <li>계정 및 프로필 정보(이메일, 닉네임, 자기소개, 프로필 이미지)</li>
        <li>이용자가 등록한 작품, 작품 설명·링크, 업로드한 스크린샷 이미지</li>
        <li>작성한 댓글, 투표(좋아요), 팔로우 관계</li>
        <li>신고·차단 기록 등 서비스 이용 관련 데이터</li>
      </ul>

      <h2>보관되는 데이터</h2>
      <p>다음 데이터는 관계 법령상 보존 의무 등에 따라 계정 삭제 후에도 일정 기간 보관될 수 있습니다.</p>
      <table className="legal-table">
        <thead><tr><th>데이터 유형</th><th>보관 사유 / 기간</th></tr></thead>
        <tbody>
          <tr><td>결제·거래 기록(향후 유료 기능 도입 시)</td><td>「전자상거래 등에서의 소비자보호에 관한 법률」 등 관계 법령에 따른 법정 보존기간 동안 보관</td></tr>
          <tr><td>운영 목적 로그</td><td>서비스 운영 목적의 보관 후 파기</td></tr>
        </tbody>
      </table>
      <p>보관되는 데이터는 보존 목적 달성 시 지체 없이 파기됩니다. 자세한 내용은 <a href="#privacy">개인정보처리방침</a>을 참고해 주세요.</p>
    </LegalPage>
  );
}

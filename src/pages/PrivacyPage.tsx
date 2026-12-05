import { LegalPage } from './LegalPage';

/**
 * 개인정보처리방침 — vibelab-legal/privacy.html 이식(코드·스키마 기반 실제 내용).
 * 사업자정보·시행일은 LegalPage 하단 meta(SSOT)가 렌더하므로 본문에선 반복하지 않음.
 */
export function PrivacyPage({ showChrome = true }: { showChrome?: boolean }) {
  return (
    <LegalPage title="개인정보 처리방침" showChrome={showChrome}>
      <p>
        <strong>바이브랩(VibeLab)</strong>(이하 &quot;회사&quot; 또는 &quot;서비스&quot;)은 이용자의 개인정보를
        중요하게 생각하며, 「개인정보 보호법」 등 관련 법령을 준수합니다. 본 방침은 서비스가 어떤
        개인정보를 어떤 목적으로 수집·이용하며, 어떻게 보관·파기하고 제3자에게 처리를 위탁하는지를
        설명합니다.
      </p>

      <h2>1. 수집하는 개인정보 항목 및 수집 방법</h2>
      <p>서비스는 회원가입 및 서비스 이용 과정에서 아래 정보를 수집합니다. (근거: 실제 데이터베이스 스키마 및 인증/기능 코드)</p>
      <table className="legal-table">
        <thead>
          <tr><th>구분</th><th>수집 항목</th><th>수집 시점·방법</th></tr>
        </thead>
        <tbody>
          <tr><td><strong>이메일 회원가입</strong></td><td>이메일 주소, 비밀번호, 닉네임</td><td>회원가입 시 이용자 직접 입력 (비밀번호는 Supabase Auth가 해시 저장하며, 회사 DB에 평문 저장하지 않음)</td></tr>
          <tr><td><strong>소셜 로그인(Apple)</strong></td><td>Apple 계정 이메일(비공개 릴레이 주소 선택 가능), 이름(최초 1회)</td><td>Apple 로그인 시 Apple로부터 전달(identityToken)</td></tr>
          <tr><td><strong>소셜 로그인(Google)</strong></td><td>Google 계정 이메일, 이름</td><td>Google 로그인 시 Google로부터 전달(ID 토큰)</td></tr>
          <tr><td><strong>프로필 정보</strong></td><td>닉네임, 자기소개(bio), 프로필 이미지(아바타)</td><td>가입 시 자동 생성 및 프로필 편집 시</td></tr>
          <tr><td><strong>작품 게시 정보</strong></td><td>작품 제목·설명·링크(URL), 업로드한 스크린샷 이미지, 태그</td><td>이용자가 작품을 등록할 때</td></tr>
          <tr><td><strong>커뮤니티 활동 정보</strong></td><td>댓글, 투표(좋아요), 팔로우 관계</td><td>이용자가 댓글·투표·팔로우할 때</td></tr>
          <tr><td><strong>신고·차단 정보</strong></td><td>신고 대상, 신고 사유, 차단 관계</td><td>이용자가 콘텐츠·이용자를 신고·차단할 때</td></tr>
          <tr><td><strong>접속 로그</strong></td><td>접속 로그(IP 등 네트워크 정보)</td><td>서비스 제공 과정에서 인프라(Supabase·호스팅)에 자동 기록</td></tr>
        </tbody>
      </table>
      <ul>
        <li><strong>비밀번호:</strong> 서비스 자체 DB에 평문으로 저장하지 않으며, 인증 처리는 Supabase Auth를 통해 이루어집니다.</li>
        <li>서비스는 별도의 위치정보, 연락처 등 단말기 저장소 정보를 수집하지 않습니다. 사진첩은 이용자가 작품 스크린샷을 업로드할 때 선택한 이미지에 한해 접근합니다.</li>
        <li><strong>광고 식별자:</strong> 현재 버전은 광고를 게재하지 않으며, 광고 식별자(IDFA 등)를 수집하거나 이용자를 추적하지 않습니다. 향후 광고를 도입할 경우 별도 동의(ATT 등) 절차를 거치며 본 방침을 갱신합니다.</li>
      </ul>

      <h2>2. 개인정보의 수집 및 이용 목적</h2>
      <ul>
        <li><strong>회원 식별 및 관리:</strong> 회원가입, 로그인, 계정 유지</li>
        <li><strong>핵심 서비스 제공:</strong> 작품 게시·공유, 투표·댓글 등 커뮤니티 기능, 팔로우, 랭킹 산출·노출</li>
        <li><strong>서비스 운영·개선·부정이용 방지:</strong> 신고·차단 처리, 오류 분석, 서비스 개선 및 신규 기능 개발</li>
        <li><strong>고지 및 안내:</strong> 서비스 관련 공지사항 전달</li>
      </ul>

      <h2>3. 개인정보의 보유 및 이용 기간, 파기</h2>
      <h3>3.1 원칙</h3>
      <p>회사는 개인정보의 수집·이용 목적이 달성되면 해당 정보를 지체 없이 파기합니다. 다만 관계 법령에 따라 보존 의무가 있는 경우 해당 기간 동안 보관합니다.</p>
      <h3>3.2 항목별 보유 기간</h3>
      <table className="legal-table">
        <thead><tr><th>항목</th><th>보유 기간</th></tr></thead>
        <tbody>
          <tr><td><strong>회원 정보(프로필·이메일)</strong></td><td>회원 탈퇴 시까지 (탈퇴 처리 방식은 4항 참조)</td></tr>
          <tr><td><strong>작품·댓글·투표·팔로우 등 활동 데이터</strong></td><td>이용자가 삭제하거나 계정 삭제 시까지. 계정 삭제 시 연동 삭제(<code>on delete cascade</code>)</td></tr>
          <tr><td><strong>업로드 이미지</strong></td><td>작품·계정 삭제 시 스토리지에서 함께 삭제</td></tr>
          <tr><td><strong>접속 로그(인프라 자동 기록)</strong></td><td>서비스 운영 목적 달성 시까지 보관 후 정기적으로 파기</td></tr>
        </tbody>
      </table>
      <p><strong>법령에 따른 보존:</strong> 향후 유료 서비스(인앱 결제 등)를 도입하는 경우, 「전자상거래 등에서의 소비자보호에 관한 법률」 제6조 및 동법 시행령에 따라 대금결제·청약철회 기록(5년), 소비자 불만·분쟁처리 기록(3년) 등을 보존할 수 있으며, 도입 시 본 방침을 갱신합니다.</p>

      <h2>4. 이용자의 권리 및 행사 방법 (열람·정정·삭제·탈퇴)</h2>
      <p>이용자는 언제든지 본인의 개인정보에 대해 다음 권리를 행사할 수 있습니다.</p>
      <ul>
        <li><strong>열람 및 정정:</strong> 앱 내 프로필 화면에서 닉네임·자기소개·프로필 이미지 등 본인 정보를 확인·수정할 수 있습니다.</li>
        <li><strong>게시물 삭제:</strong> 본인이 등록한 작품·댓글을 삭제할 수 있습니다.</li>
        <li><strong>동의 철회 및 회원 탈퇴:</strong> 앱 내 <strong>프로필 화면의 &quot;계정 삭제&quot; 기능</strong>을 통해 언제든지 계정과 개인정보의 영구 삭제를 요청할 수 있습니다. 계정 삭제 시 프로필·작품·댓글·투표·팔로우·업로드 이미지가 서버에서 연쇄 삭제되며, 삭제는 되돌릴 수 없습니다. <a href="#account-deletion">계정·데이터 삭제 방법 안내</a>.</li>
      </ul>
      <p>권리 행사는 앱 내 기능을 이용하거나 아래 <strong>8. 문의처</strong>로 요청하시면, 회사는 관련 법령에 따라 지체 없이 조치합니다.</p>

      <h2>5. 개인정보 처리의 위탁 및 제3자 제공</h2>
      <p>서비스는 아래와 같이 개인정보 처리를 국내외 사업자에게 위탁하고 있습니다. 수탁자의 서버는 해외에 위치할 수 있으며(개인정보의 국외 이전에 해당), 이용자는 <strong>회원가입 시 본 개인정보처리방침을 확인하고 동의함으로써</strong> 아래 국외 이전에 동의합니다. 이용자는 국외 이전에 대한 동의를 거부할 수 있으나, 해당 처리가 필수적인 기능은 이용이 제한될 수 있습니다.</p>
      <p><strong>국외 이전 세부 사항</strong> (「개인정보 보호법」 제28조의8):</p>
      <table className="legal-table">
        <thead><tr><th>이전받는 자</th><th>이전 국가</th><th>이전 일시·방법</th><th>이전 항목</th><th>이용 목적</th><th>보유·이용 기간</th></tr></thead>
        <tbody>
          <tr><td>Supabase, Inc.</td><td>미국(한국 리전 운영)</td><td>서비스 이용 시 네트워크 전송</td><td>이메일, 프로필, 작품·댓글·투표 등 게시 콘텐츠, 업로드 이미지</td><td>데이터베이스·인증·스토리지</td><td>위탁계약 종료 또는 회원 탈퇴 시까지</td></tr>
          <tr><td>Google LLC</td><td>미국</td><td>회원가입 이메일 인증 시 전송</td><td>이메일 주소</td><td>가입 인증코드 발송(Gmail SMTP)</td><td>발송 처리 후 지체 없이 파기(수탁계약 종료 시까지)</td></tr>
        </tbody>
      </table>
      <table className="legal-table">
        <thead><tr><th>수탁자</th><th>위탁 업무</th><th>이전 정보</th></tr></thead>
        <tbody>
          <tr><td><strong>Supabase</strong></td><td>회원 인증, 데이터베이스, 이미지 파일 저장, 서버 기능 실행</td><td>이메일, 프로필, 게시 콘텐츠 등 서비스 전반의 데이터</td></tr>
          <tr><td><strong>Apple (Sign in with Apple)</strong></td><td>소셜 로그인 인증</td><td>Apple 계정 인증 정보(identityToken), 이메일·이름</td></tr>
          <tr><td><strong>Google (OAuth)</strong></td><td>소셜 로그인 인증</td><td>Google 계정 인증 정보(ID 토큰), 이메일·이름</td></tr>
          <tr><td><strong>Google (Gmail SMTP)</strong></td><td>회원가입 이메일 인증코드 발송</td><td>이메일 주소</td></tr>
        </tbody>
      </table>
      <ul>
        <li>회사는 위 목적 외에 이용자의 개인정보를 제3자에게 판매하거나 마케팅 목적으로 제공하지 않습니다.</li>
        <li><strong>이미지 접근 통제:</strong> 업로드된 이미지는 서비스 운영 목적으로만 이용되며, 접근 권한(RLS)으로 보호됩니다.</li>
      </ul>

      <h2>6. 만 14세 미만 아동의 개인정보 보호</h2>
      <ul>
        <li>서비스는 원칙적으로 <strong>만 14세 미만 아동을 대상으로 하지 않으며</strong>, 만 14세 미만 아동의 회원가입을 허용하지 않습니다.</li>
        <li>회원가입 화면에서 이용자는 <strong>이용약관·개인정보처리방침 동의</strong> 항목에 명시적으로 동의(체크)해야 가입을 진행할 수 있으며, 이 동의 없이는 계정을 생성할 수 없습니다.</li>
        <li>회사가 만 14세 미만 아동의 개인정보가 법정대리인의 동의 없이 수집된 사실을 확인한 경우, 지체 없이 해당 정보를 파기합니다.</li>
      </ul>

      <h2>7. 개인정보의 안전성 확보 조치</h2>
      <ul>
        <li><strong>접근 통제(RLS):</strong> 민감 데이터 테이블은 Row Level Security를 활성화하여 이용자별 접근을 통제합니다.</li>
        <li><strong>비밀번호 보호:</strong> 비밀번호 원문 미저장, Supabase Auth를 통한 해시 처리.</li>
        <li><strong>전송 구간 암호화:</strong> 모든 통신은 HTTPS로 이루어집니다.</li>
        <li><strong>로그 내 개인정보 최소화:</strong> 오류 로그에 직접 식별 민감정보(비밀번호 등)를 기록하지 않습니다.</li>
      </ul>

      <h2>8. 개인정보 보호책임자 및 문의처</h2>
      <p>개인정보 관련 문의, 열람·정정·삭제·탈퇴 요청은 아래로 연락해 주시기 바랍니다.</p>
      <ul>
        <li><strong>개인정보 보호책임자:</strong> 박훈재 (대표자)</li>
        <li><strong>연락처(이메일):</strong> <a href="mailto:longpapa82@gmail.com">longpapa82@gmail.com</a></li>
      </ul>

      <h2>9. 처리방침의 변경</h2>
      <p>본 개인정보 처리방침은 법령·서비스 정책 변경에 따라 개정될 수 있으며, 변경 시 앱 내 공지사항 등을 통해 고지합니다.</p>
    </LegalPage>
  );
}

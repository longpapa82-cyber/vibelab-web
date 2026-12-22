# Codex 최종 오픈(출시) 점검 요청 — vibelab.link 웹 서비스

vibeLab 웹 서비스(Next.js 15 App Router + Supabase SSR, 모노레포 apps/web + packages/core)가
**이미 vibelab.link 에 라이브 운영 중**이다. 정식 홍보/오픈 전 최종 점검이다.
대상 저장소: `/Users/hoonjaepark/projects/vibelab-web` (브랜치 feat/web-app-nextjs).

## 점검 4개 영역 (각각 별도 섹션으로 보고)

### A. 상세 코드 리뷰
- apps/web(서버액션 actions.ts, 라우트, 컴포넌트), packages/core/src(서비스 로직) 전반.
- 버그/논리오류, 에러 미처리, 경쟁상태, 타입 구멍(any·unknown 캐스팅), N+1·불필요 왕복,
  죽은 코드, SSR/CSR 경계 오류, dynamic import 로 인한 로그인 상태 깜빡임 리스크
  (최근 providers.tsx·NavBar.tsx 의 supabase createClient dynamic import 변경 — 세션 구독
  지연이 로그인/로그아웃 UI 에 문제 없는지 집중 확인).
- 심각도(Critical/High/Medium/Low)로 분류.

### B. 보안 점검 (출시 전 최우선)
- **비밀/키 노출**: service_role 키, Supabase secret, Apple client secret, OAuth secret 이
  클라이언트 번들이나 소스에 노출되는지. `scripts/apple-client-secret.mjs`,
  `apps/web/lib/supabase/*`, `.env.example` 확인. NEXT_PUBLIC_ 접두사 오용(비공개 키를
  public 으로).
- **인증/인가**: 서버액션의 requireAuth/getUser 가드가 모든 쓰기에 있는지. RLS 의존 vs
  서버 가드 심층방어. 관리자 액션(admin/actions.ts, adminService.ts) 권한검증.
- **IDOR**: 남의 리소스(댓글·작품·프로필·업로드 URL) 수정/삭제 방어. uploadService.ts 의
  Storage URL 소유검증(isOwnedThumbnailUrl).
- **입력검증/XSS**: UGC(댓글·작품설명·링크) 렌더링 시 이스케이프, link_url 스킴검증
  (javascript: 등 차단), dangerouslySetInnerHTML 사용처.
- **오픈 리다이렉트**: auth/callback 의 next 파라미터 검증(safeNext).
- **미들웨어**: middleware.ts 의 동의 게이트·세션갱신·공개경로 분기가 보안구멍 없는지.
- **헤더/CSP**: 보안 응답헤더(CSP, HSTS 등) 설정 여부.
- OWASP Top 10 관점. 심각도 분류 + 파일:라인.

### C. 사실성·법규 위배 점검
- **허위/과장 표현**: 마케팅 문구("세계최초" "100% 안전" 등 입증불가·과장), 홈/소개/OG
  메타의 주장이 실제 기능과 일치하는지.
- **개인정보/법규**: privacy(개인정보처리방침)·terms(약관) 페이지 내용 존재·충실성,
  consent(동의) 플로우. 한국 서비스 기준 — 개인정보 수집항목·보유기간·3자제공 고지,
  만 14세 미만 동의, 회원탈퇴·데이터삭제 경로. packages/core/src/legal.ts 확인.
- **사업자 정보**: 전자상거래법상 사업자정보 표기 의무 여부(현재 무료 커뮤니티로 보임 —
  유료/판매 없으면 완화되나, 푸터에 운영주체·연락처·개인정보책임자 표기 권장 여부 판단).
- **저작권/제3자**: 외부 이미지(pravatar·unsplash 등) 사용의 라이선스 적절성, 폰트 라이선스.

### D. 최종 오픈 점검 (출시 체크리스트)
- SEO: robots.ts·sitemap.ts·메타태그·OG 이미지 정상, noindex 가 실수로 남아있지 않은지.
- 에러 처리: error.tsx·not-found.tsx·로딩 상태.
- 접근성(a11y): 폼 라벨·aria·키보드 네비·대비(간단 수준).
- 성능: 최근 적용된 Vercel 리전(icn1)·번들분리·revalidate 제거가 올바른지.
- 깨진 링크·미완성(TODO·placeholder·목업 텍스트·assetlinks.json 의 REPLACE_WITH 등).
- 환경변수 필수값 누락 시 fail-closed 동작.

## 출력 규칙 (중요)
- **코드를 직접 수정하지 마라.** 어떤 파일도 편집/생성 금지(이 지시서 외).
- 결과를 **아래 파일 하나에만** Markdown 으로 작성:
  `/Users/hoonjaepark/projects/vibelab-web/claudedocs/CODEX-LAUNCH-AUDIT-RESULT.md`
- 구성: A/B/C/D 4개 섹션, 각 발견에 **심각도 + 파일:라인 근거 + 권장 조치**.
- 맨 위에 **출시 Go/No-Go 판정**과 **반드시 고쳐야 할 Blocker 목록**(있으면)을 요약.
- 추측과 확정을 구분하고, 라이브 동작은 필요시 명시(코드 기반 점검이 원칙).
- 과장·단정 금지. 발견 없으면 "없음"으로.

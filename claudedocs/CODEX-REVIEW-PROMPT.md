# codex 전체 프로덕션 점검 지시서 (read-only)

당신은 vibeLab **웹 서비스**(`/Users/hoonjaepark/projects/vibelab-web`)의 최종 프로덕션 출시 전 코드 리뷰어입니다.
이 프로젝트는 기존 iOS/Android 앱(vibeLab)을 **웹에서도 완전 동등하게** 쓰게 하는 Next.js 15 App Router + Supabase SSR 모노레포입니다.

## 절대 규칙
- **코드를 절대 수정하지 마세요.** 읽기 전용 분석만. 발견 사항을 MD 파일로만 작성합니다.
- 출력 파일: `/Users/hoonjaepark/projects/vibelab-web/claudedocs/CODEX-PRODUCTION-AUDIT.md` **딱 하나만** 작성(덮어쓰기).
- 추측이 아니라 **실제 파일을 읽고** 근거(파일:라인)와 함께 지적하세요.
- 각 이슈에 **CRITICAL / HIGH / MEDIUM / LOW** 심각도와 **구체적 수정 방향**을 제시하세요.

## 점검 범위 (전체 코드)
- `apps/web/` — Next.js 앱(app 라우트, 컴포넌트, lib/supabase SSR 3-클라이언트, middleware, 서버액션)
- `packages/core/` — 공유 로직(postService, authService, profileService, followService, moderationService, notificationService, adminService, uploadService, seo, validation, mappers, select)
- `apps/web/tests/` — Playwright E2E

## 점검 항목 (아래 전부 커버)

### 1. 상세 코드 리뷰
- 타입 안전성(any 남용, 부정확한 캐스팅 `as unknown as`), 에러 처리 누락, 비동기 레이스
- SSR/CSR 경계, hydration mismatch 위험(Date.now/Math.random), 'use client'/'use server' 오용
- React 19/Next 15 관례 위반, Suspense 경계, 서버액션 보안
- 중복/데드코드, 네이밍/구조 일관성

### 2. 보안 점검 (가장 중요)
- **인증/인가**: 서버액션의 getUser 가드, RLS 의존 vs 코드 검증, 관리자 액션 권한
- **IDOR**: 사용자가 보낸 식별자/URL을 소유권 검증 없이 신뢰하는 곳(특히 썸네일 URL, 작품 수정/삭제)
- **오픈 리다이렉트**: next 파라미터, OAuth 콜백
- **XSS**: dangerouslySetInnerHTML(JSON-LD 등), 사용자 입력 렌더
- **시크릿 노출**: 클라이언트 번들에 service_role 키/비밀 유출, .env 처리
- **입력 검증**: 시스템 경계(폼, URL, 태그)의 검증 누락, SQL injection(PostgREST라 낮지만 확인)
- **CSRF/PKCE**: OAuth 플로우

### 3. 사실/법적 위배 점검
- UI 텍스트·마케팅 문구 중 **사실이 아닌 과장**("100% 안전", 허위 수치, 미구현 기능을 구현된 것처럼 표기)
- 이용약관(`/terms`)·개인정보처리방침(`/privacy`) 내용이 **실제 데이터 처리와 일치하는지**, 법적 필수 고지 누락
- 앱스토어/구글플레이 링크·배지의 정확성(아직 미출시인데 출시된 것처럼?)
- 저작권/상표 문제, 오픈소스 라이선스 고지 누락

### 4. 최종 프로덕션 점검
- 환경변수 누락 시 안전 실패, 빌드 산출물, 콘솔 로그 잔존(디버그)
- 성능: N+1 쿼리, 무제한 쿼리(LIMIT 없음), 번들 크기, 이미지 최적화
- 접근성(a11y): aria, 키보드, 대비, reduced-motion
- SEO: 메타태그, 사이트맵, robots
- 배포 준비도: Vercel 전환 시 리스크, 하드코딩된 URL/포트

## 출력 형식 (CODEX-PRODUCTION-AUDIT.md)
```
# vibeLab 웹 프로덕션 점검 (codex)

## 요약
- CRITICAL n / HIGH n / MEDIUM n / LOW n
- 출시 판정: GO / NO-GO / 조건부 GO

## CRITICAL
### [C-01] 제목
- 파일:라인
- 문제: ...
- 수정 방향: ...

## HIGH
...(동일 형식)

## MEDIUM / LOW
...

## 사실/법적 이슈
...

## 긍정적으로 잘 된 점
...
```

철저하게, 그러나 거짓 양성을 경계하세요. 확신이 낮으면 LOW로 분류하고 "확인 필요"로 표기하세요.
작업을 마치면 "AUDIT 완료: claudedocs/CODEX-PRODUCTION-AUDIT.md" 라고만 응답하세요.

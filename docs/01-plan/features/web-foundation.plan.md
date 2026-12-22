# Plan: web-foundation (Phase 0)

> vibeLab 웹 서비스 전환의 기반 구축. 빈 화면이라도 **로그인 세션이 SSR까지 흐르는 뼈대**를 완성한다.
> 상위 계획: `../../../vibeLab/claudedocs/WEB-SERVICE-MASTER-PLAN.md`
> 작성일: 2026-12-22

## 1. 목표 (Goal)

iOS/Android 전용 서비스를 웹에서 완전 동등하게 이용 가능하게 만드는 전환의 **1단계**. 본 Phase는 기능이 아니라 **인프라**를 세운다:

- Next.js 15 App Router 프로젝트가 `app.vibelab.link`에서 동작
- `@supabase/ssr` 쿠키 기반 인증으로 **SSR/Server Component에서 세션 인식**
- 앱의 순수 비즈니스 로직(`preview/src/lib`)을 `packages/core`로 공유
- 디자인 토큰 이식으로 앱과 시각 일관성

> 이 Phase의 완료 기준은 "로그인하면 서버 컴포넌트가 `getUser()`로 유저를 읽을 수 있다"이다. 화면 디자인·기능은 Phase 1+.

## 2. 범위 (Scope)

### In Scope
- [ ] pnpm 모노레포 구조: `apps/web`(Next), `packages/core`(로직), `packages/ui-tokens`(토큰)
- [ ] Next.js 15 App Router + TypeScript 스캐폴드
- [ ] `@supabase/ssr` 3-클라이언트: `lib/supabase/server.ts`, `lib/supabase/client.ts`, `middleware.ts`
- [ ] 세션 리프레시 미들웨어 (토큰 자동 갱신)
- [ ] `packages/core` 초기 포팅: `supabase.ts`(쿠키화), `types.ts`, `validation.ts`, `postService.ts`(읽기 함수)
- [ ] 디자인 토큰 이식 (`tokens.css` + 앱 `theme.tsx` → `packages/ui-tokens`)
- [ ] Vercel 프로젝트 + `app.vibelab.link` DNS 연결
- [ ] 환경변수 설정 (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`)
- [ ] 스모크 검증 라우트: `/` 홈 + `/_health` (세션 유무 표시)

### Out of Scope (후속 Phase)
- 피드/상세/프로필 UI (Phase 1)
- 가입/로그인 화면 (Phase 2) — 단, 인프라는 Phase 0에서 준비
- 쓰기/상호작용 (Phase 3), 계정/알림 (Phase 4), 관리자 (Phase 5)
- 백엔드 변경 (원칙적으로 0건)

## 3. 요구사항 (Requirements)

### 기능 요구사항 (FR)
| ID | 요구사항 | 우선순위 |
|----|----------|----------|
| FR-01 | Server Component에서 `createClient()`로 Supabase 접근, 쿠키 세션 인식 | P0 |
| FR-02 | Client Component에서 `createBrowserClient()`로 Supabase 접근 | P0 |
| FR-03 | middleware가 매 요청 `getUser()`로 세션 토큰 자동 갱신 | P0 |
| FR-04 | `packages/core`의 읽기 함수가 앱·웹 동일 결과 반환 | P0 |
| FR-05 | `/_health`에서 로그인/비로그인 상태 구분 표시 | P1 |
| FR-06 | 디자인 토큰이 CSS 변수로 노출되어 Phase1+ 재사용 | P1 |

### 비기능 요구사항 (NFR)
| ID | 요구사항 | 기준 |
|----|----------|------|
| NFR-01 | SSR 인증은 HTTP-only 쿠키 (localStorage 금지) | 보안 — XSS 토큰탈취 방지 |
| NFR-02 | `detectSessionInUrl: false` + `flowType: 'pkce'` 유지 | 보안 — OAuth CSRF 가드 (앱 supabase.ts 계승) |
| NFR-03 | anon 키는 `profiles` 직접 SELECT 금지, 조인 우회 | RLS 제약 (42501 회피) |
| NFR-04 | 빌드/타입체크 통과 (`tsc --noEmit`) | 품질 게이트 |

## 4. 제약 & 가정 (Constraints & Assumptions)

- **백엔드 불변**: 앱·관리콘솔이 쓰는 Supabase(`ugnidrddovpsykhenczb`)에 웹이 3번째 클라이언트로 붙음. 신규 테이블/정책 0건 목표.
- **anon 읽기 제약**: `profiles` 직접 SELECT 막힘 → `posts→profiles` FK 조인 (메모리 교훈 + DB 리포트 확인됨).
- **앱 supabase.ts는 그대로 못 씀**: localStorage 방식은 SSR에서 못 읽음 → 쿠키 어댑터로 교체 필수.
- **도메인 분리**: 랜딩 `vibelab.link`(CF Pages 유지) ∥ 웹앱 `app.vibelab.link`(Vercel 신규).

## 5. 성공 기준 (Definition of Done)

- [ ] `app.vibelab.link`에 Next.js 앱 배포 성공
- [ ] 로그인 쿠키가 있을 때 Server Component `getUser()`가 유저 반환, 없을 때 null
- [ ] middleware 통과 후 세션 만료 없이 유지
- [ ] `packages/core` 읽기 함수 1개 이상이 웹에서 실제 Supabase 데이터 반환
- [ ] `tsc --noEmit` 통과
- [ ] 디자인 토큰 CSS 변수 로드 확인

## 6. 리스크

| 리스크 | 완화 |
|--------|------|
| 🔴 SSR 세션 미동작 (localStorage 잔재) | 쿠키 어댑터 전용, `/_health`로 조기 검증 |
| 🟡 RN 전용 import가 core 포팅 시 섞임 | `preview/src/lib`에서 `react-native`/`expo-*` import 제거하며 순수화 |
| 🟡 모노레포 설정 복잡도 | pnpm workspace 최소 구성, 점진 확장 |

## 7. 병렬화 분석

독립 작업 3갈래 — 동시 진행 가능:
1. **인프라**: Vercel + DNS + 환경변수 (배포팀)
2. **core 포팅**: lib 순수화 (로직)
3. **토큰 이식**: tokens.css → ui-tokens (디자인)

→ 합류 지점: `/_health` 스모크 검증 (세 갈래 모두 필요)

## 8. 다음 단계

`/pdca design web-foundation` — 아키텍처·파일구조·코드 인터페이스 상세 설계

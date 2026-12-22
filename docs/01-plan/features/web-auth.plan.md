# Plan: web-auth (Phase 2)

> 웹에서 가입·로그인·동의 완결. Phase 3(쓰기)의 전제. 보안 최우선.
> 상위: `../../../vibeLab/claudedocs/WEB-SERVICE-MASTER-PLAN.md` · Phase 0·1 인프라 재사용.
> 작성일: 2026-12-22

## 1. 목표
"웹에서 계정을 만들고 로그인하고, 필수 동의를 완결한다." 쓰기 기능(Phase 3)의 관문.

- 이메일 OTP 가입(2단계: 코드발송 → 검증+계정생성+로그인)
- 이메일+비번 로그인
- Google OAuth (웹 redirect flow)
- 동의 게이트(소셜 신규용, PIPA 필수 3종)
- 쿠키 세션으로 SSR·미들웨어와 일관(Phase 0 인프라)

## 2. 범위

### In Scope
- [ ] `/signup` — OTP 2단계(send-otp → verify-email-code Edge 재사용) + 동의 수집
- [ ] `/login` — signInWithPassword(이메일+비번)
- [ ] Google OAuth redirect: `signInWithOAuth({provider:'google', redirectTo})` + `/auth/callback` Route Handler(`exchangeCodeForSession`)
- [ ] 동의 게이트: 소셜 신규(`needsConsent` RPC) → `/consent` → save-consent Edge
- [ ] 로그아웃(`signOut`) + NavBar 로그인상태 반영
- [ ] core 확장: `authService`(client 주입형) — sendSignupOtp/verifySignupOtp/signIn/needsConsent/saveConsent/signOut
- [ ] 세션 상태 공유: 로그인/비로그인에 따라 NavBar CTA 전환
- [ ] 보안: CSRF·쿠키속성·OAuth state·fail-closed 동의

### Out of Scope
- Apple 로그인(웹은 Sign in with Apple JS 별도) → 후속(선택)
- 쓰기/상호작용(좋아요·댓글·작품등록) → Phase 3
- 비밀번호 재설정·이메일 변경 → 후속
- 푸시 토큰 등록(웹 미지원) → Phase 4에서 폴링

## 3. 요구사항

### 기능 (FR)
| ID | 요구사항 | 우선 |
|----|----------|------|
| FR-01 | `/signup` 이메일 OTP 가입(코드발송→검증→계정생성→자동로그인) | P0 |
| FR-02 | `/login` 이메일+비번 로그인 → 쿠키 세션 | P0 |
| FR-03 | Google OAuth redirect → `/auth/callback` 코드교환 → 쿠키 세션 | P0 |
| FR-04 | 가입 시 동의 수집(약관/개인정보/14세/마케팅), 서버 기록 | P0 |
| FR-05 | 소셜 신규 → 동의 게이트(`/consent`) 통과해야 서비스 이용 | P0 |
| FR-06 | 로그아웃 + 세션상태 UI 반영(NavBar) | P1 |
| FR-07 | 이미 가입된 이메일 OTP 재발송 시 안내(409 EMAIL_EXISTS) | P1 |

### 비기능 (NFR)
| ID | 요구사항 | 기준 |
|----|----------|------|
| NFR-01 | OAuth는 exchangeCodeForSession만, detectSessionInUrl=false | CSRF 가드(앱 계승) |
| NFR-02 | 동의 조회 실패 시 fail-closed(throw), fail-open 금지 | PIPA 우회 방지(S02) |
| NFR-03 | 비번·코드 등 민감입력 로그 금지, HTTPS only | 보안 |
| NFR-04 | Edge Function CORS(ALLOWED_ORIGIN)에 app.vibelab.link 허용 또는 서버경유 | CORS |
| NFR-05 | 쿠키 HttpOnly·SameSite·Secure | 세션 탈취 방지 |
| NFR-06 | tsc+build 통과, security-reviewer 검토 | 품질 |

## 4. 제약 & 가정
- **Edge Function 재사용**: send-otp·verify-email-code·save-consent·delete-account 그대로. 백엔드 변경 0 목표.
- **CORS 주의(NFR-04)**: Edge CORS가 `ALLOWED_ORIGIN` env(fallback `*`). 브라우저에서 invoke 시 app.vibelab.link 허용 필요. **대안**: 서버 액션/Route Handler에서 invoke(서버→Edge는 CORS 무관) → 권장(민감값이 브라우저 네트워크에 덜 노출).
- **OAuth redirect URI 등록(선행)**: Google Cloud Console에 `https://app.vibelab.link/auth/callback` + 로컬 `http://localhost:3000/auth/callback`.
- **Supabase Auth redirect allowlist**: Supabase 대시보드 Auth URL Configuration에 콜백 URL 추가.
- **동의 불변식(NFR-02)**: 앱 S02 — needsConsent RPC 실패를 "동의완료"로 처리 금지.

## 5. 성공 기준 (DoD)
- [ ] 웹에서 신규 이메일로 OTP 가입 → 자동 로그인 → 쿠키 세션 확인
- [ ] 로그인/로그아웃 왕복, NavBar 상태 반영
- [ ] Google OAuth → /auth/callback → 로그인(실환경 또는 로컬)
- [ ] 소셜 신규 → 동의 게이트 → 통과
- [ ] 미동의 상태로 서비스 우회 불가(fail-closed 검증)
- [ ] tsc+build 통과, security-reviewer HIGH 0

## 6. 리스크
| 리스크 | 심각도 | 완화 |
|--------|--------|------|
| OAuth CSRF/오픈리다이렉트 | 🔴 | exchangeCodeForSession만, redirectTo 고정, state 검증 |
| 동의 게이트 우회 | 🔴 | fail-closed(NFR-02), 미들웨어/서버에서 재확인 |
| Edge CORS 차단 | 🟡 | 서버경유 invoke(권장) — CORS 무관 |
| OTP 중복가입 혼선 | 🟡 | 409 EMAIL_EXISTS 명확 안내(FR-07) |
| 비번 평문 노출 | 🔴 | HTTPS·서버액션·로그 금지 |

## 7. 병렬화
OTP 가입(`/signup`) ∥ 로그인(`/login`) ∥ OAuth(`/auth/callback`) — core authService 선행 후 독립. 동의 게이트는 OAuth 후속.

## 8. 다음
`/pdca design web-auth` — authService 포팅·OAuth 콜백·동의 게이트·서버경유 invoke·세션 Context 설계. security-reviewer 사전 참여.

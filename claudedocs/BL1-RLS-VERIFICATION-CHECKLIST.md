# BL-1 운영 RLS·권한 경계 검증 체크리스트

> codex 오픈 점검(2026-12-22)의 **Blocker BL-1** 해소용. 코드가 아니라 **운영 DB에 대한 권한 분리 증거**가 필요하다.
> 전문: `CODEX-LAUNCH-AUDIT-RESULT.md` B-01.

## 왜 필요한가

- RLS·Storage 정책·Edge Function 정의가 **이 repo에 없음**(Supabase 대시보드/루트 supabase 쪽).
- 내가 수정한 서버 소유권 가드(B-02, 커밋 876303a)는 **심층방어**일 뿐, RLS 최종 검증을 대체하지 못한다.
- 특히 **DELETE는 RLS가 0행만 지워도 error 없이 성공 응답**할 수 있어, "버튼이 안 보인다 / TypeScript 통과"만으로는 안전을 증명할 수 없다.

---

## A. 자동 검증 (스크립트) — IDOR·권한상승·비로그인 경계

전용 테스트 계정 **2개**(서로 다른 일반 사용자, 쓰고 버릴 계정 권장)로 실행한다.

```bash
cd apps/web
RLS_USER_A_EMAIL='a@example.com' RLS_USER_A_PASSWORD='...' \
RLS_USER_B_EMAIL='b@example.com' RLS_USER_B_PASSWORD='...' \
node scripts/verify-rls.mjs
```

스크립트가 **의도적으로 공격을 시도하고 거부되면 PASS**. 검증 항목:

| # | 시나리오 | 기대 |
|---|---|---|
| 1 | userA 자기 작품 생성 | 성공(정상 경로 확인) |
| 2 | userB → userA 작품 **UPDATE** | 거부(값 불변) |
| 3 | userB → userA 작품 **DELETE** | 거부(행 존재 유지) ← 0행삭제 위장 탐지 |
| 4 | userB INSERT **author_id 위조** | 거부 |
| 5 | userB **is_admin=true 상승** | 거부 |
| 6 | anon **email 민감필드 SELECT** | 미노출 |
| 7 | anon 작품 **INSERT** | 거부 |
| 8 | userB → userA **follow 관계 삭제** | 거부 |

- **하나라도 FAIL** → RLS 정책 수정 전 정식 오픈 금지. exit code 1.
- 스크립트는 생성한 테스트 작품을 자동 정리한다(실패 시 postId 출력).

---

## B. 수동 검증 (스크립트로 못 하는 부분)

### B-1. admin-api — 비관리자 차단
- [ ] **비로그인**으로 admin-api Edge Function 호출 → 401/403
- [ ] **일반 사용자 JWT**로 admin-api 각 action 호출 → 403 (서버가 판정한 관리자만 허용)
- [ ] body에 `role`/`target` 등을 넣어도 신뢰하지 않는지(권한 우회 불가)
- 참고: 웹 `isAdmin()`은 usage_stats HTTP 성공 여부에만 의존(`adminService.ts:55`) — 실제 DB 관리자 정책과 일치하는지 확인

### B-2. send-otp / verify-email-code — 레이트리밋·코드 안전
- [ ] 같은 이메일/IP로 OTP 반복 요청 시 **발송 제한** 걸리는지
- [ ] 코드 **TTL 만료** 후 사용 불가, **1회 사용 후 재사용 불가**
- [ ] 이미 가입된 이메일은 signup 모드에서 409 차단(의도된 동작, [[signup-otp-email-exists-guard]] 참고)
- [ ] 실제 코드/비밀번호가 **로그에 남지 않는지**

### B-3. save-consent / delete-account — 본인 한정·파기 범위
- [ ] delete-account가 **본인 JWT에서만** 대상 결정(타인 계정 삭제 불가)
- [ ] 탈퇴 시 Auth / DB / **Storage(썸네일)** / 백업까지 파기 범위 확인
- [ ] 미동의 사용자도 탈퇴 경로 접근 가능한지(C-02 개선항목과 연계)

### B-4. Storage thumbnails — 소유 경로 강제
- [ ] 업로드/삭제가 `{auth.uid()}/` 소유 경로로 강제되는지
- [ ] **다른 사용자의 객체 삭제 거부**
- [ ] 경로 깊이·파일 타입·크기 제한

### B-5. 숨김/차단 콘텐츠 읽기 (B-04)
- [ ] hidden/removed 작품·댓글이 일반 사용자 SELECT에서 제외되는지(RLS 또는 쿼리 status 필터)
- [ ] 차단한 사용자의 콘텐츠가 안 보이는지

---

## 재판정 조건 (codex)

> BL-1의 운영 권한 검증과 BL-2의 고지 수정을 완료한 뒤, 전용 계정으로 가입·로그인·동의 거부/철회·작품/댓글 권한·탈퇴를 확인.
> **"웹에서 버튼 안 보임 / 주석에 RLS라고 적힘 / TypeScript 통과"만으로 보안 검증 완료 처리하지 않는다.**

- A(자동) 전부 PASS + B(수동) 전부 체크 → BL-1 해소.
- BL-2는 코드로 완료(legal.ts 국외이전 고지 구체화, 커밋 예정).

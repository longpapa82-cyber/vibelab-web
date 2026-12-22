# E2E 테스트 (Playwright)

vibeLab 웹의 엔드투엔드 회귀 테스트. 공개 경로 스모크 + 로그인 상태 읽기전용 검증.

## 실행

```bash
# 공개 스모크만(인증 불필요) — 데스크톱 + 모바일
pnpm test:e2e

# 로그인 상태 테스트까지(심사 계정 세션 재사용)
E2E_EMAIL='<심사계정이메일>' E2E_PASSWORD='<비번>' pnpm test:e2e

# UI 모드(디버깅)
pnpm test:e2e:ui

# 실패 리포트 열기
pnpm test:e2e:report
```

> 심사 계정은 메모리 `vibelab-review-account` 참고. 환경변수 미설정 시 authed 스위트는 자동 skip.

## 구조

| 파일 | 내용 | 인증 |
|------|------|------|
| `e2e/public-smoke.spec.ts` | 랜딩·탐색·검색·소개·법적·상세·프로필·보호경로 리다이렉트·모바일 햄버거 | ❌ |
| `e2e/auth.setup.ts` | 심사 계정 로그인 → `tests/.auth/user.json` 세션 저장 | — |
| `e2e/authed-readonly.spec.ts` | 로그인 피드·팔로잉 탭·설정·차단목록·저장·활동·작품올리기 (읽기전용) | ✅ |

## 프로젝트(playwright.config.ts)

- `chromium` / `mobile` — 공개 스모크(authed 제외)
- `setup` — 세션 저장(E2E_EMAIL/PASSWORD 있을 때만 실제 수행)
- `authed` — setup 의존, 저장된 세션 재사용

## 원칙

- **데이터 변동에 견고**: 하드코딩 post id 대신 "홈 카드 클릭 → 상세" 실사용자 경로
- **운영 데이터 보호**: authed 는 **읽기 전용**. 팔로우/차단 같은 상태변경은 전용 테스트계정/격리환경 생기면 확장
- **에러 바운더리 가드**: 모든 페이지에서 `app/error.tsx`('일시적인 오류') 미발동 확인
- **세션 토큰 비밀**: `tests/.auth/` 는 gitignore(절대 커밋 금지)

## 다음 확장 후보

- 팔로우 토글 → 팔로잉 피드 반영(상태변경, 전용 계정 필요)
- 차단 → 해제 → 콘텐츠 재노출(revalidate 검증)
- 작품 등록 전체 플로우(이미지 업로드 포함)
- 시각 회귀(스크린샷) — 320/768/1024/1440 브레이크포인트

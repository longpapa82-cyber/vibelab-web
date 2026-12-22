# Apple 웹 로그인 설정 가이드 (H-04)

웹에 **Apple로 계속하기** 버튼을 추가했습니다(`app/(auth)/AppleButton.tsx`). 코드는 완료됐지만, 실제로 동작하려면 **Supabase + Apple Developer 설정**이 필요합니다. 아래 순서로 진행하세요.

> 목표: 기존 iOS 앱에서 Apple로만 가입한 회원이 **같은 계정으로** 웹에서 로그인.

---

## 1. Apple Developer — Service ID 생성 (웹용)

iOS 앱은 App ID(`com.hoonjaepark.vibelab`)로 Sign in with Apple을 쓰지만, **웹은 별도 Service ID**가 필요합니다.

1. [Apple Developer](https://developer.apple.com/account) → Certificates, IDs & Profiles → **Identifiers** → `+`
2. **Services IDs** 선택 → Continue
3. Description: `VibeLab Web`, Identifier: `com.hoonjaepark.vibelab.web` (예시, App ID와 달라야 함)
4. 생성 후 그 Service ID를 열어 **Sign In with Apple** 체크 → **Configure**
   - Primary App ID: `com.hoonjaepark.vibelab` (기존 iOS 앱 선택 — **같은 계정 연결의 핵심**)
   - Domains: `ugnidrddovpsykhenczb.supabase.co` (Supabase 프로젝트 도메인)
   - Return URLs: `https://ugnidrddovpsykhenczb.supabase.co/auth/v1/callback`
   - (커스텀 도메인 vibelab.link 쓸 경우 해당 도메인도 추가)

## 2. Apple Developer — Sign in with Apple Key 생성

1. **Keys** → `+` → 이름 `VibeLab Web Signin` → **Sign in with Apple** 체크 → Configure → Primary App ID 선택
2. 생성 후 **`.p8` 키 파일 다운로드**(1회만 가능, 분실 주의) + **Key ID** 기록
3. **Team ID** 기록 (우상단, 예: `VC5L9S5QPX`)

## 3. Supabase — Apple provider 활성화

1. Supabase 대시보드 → Authentication → **Providers** → **Apple** → Enable
2. 입력:
   - **Client IDs**: `com.hoonjaepark.vibelab` (iOS App ID) + `com.hoonjaepark.vibelab.web` (웹 Service ID) 둘 다 쉼표로 (기존 iOS 토큰도 계속 받으려면 App ID 포함)
   - **Secret Key (for OAuth)**: 아래 "Client Secret" 생성값
3. **Client Secret 생성** (Apple은 JWT 형식 secret 요구):
   - Supabase 문서의 생성기 또는 스크립트 사용: Team ID + Key ID + Service ID + `.p8` 키로 JWT 생성
   - 참고: https://supabase.com/docs/guides/auth/social-login/auth-apple#generating-a-client-secret
   - ⚠️ 이 secret은 **최대 6개월 만료** → 만료 전 재생성 필요(캘린더 알림 권장)

## 4. Redirect URL 확인

- Supabase Apple provider 화면의 **Callback URL (for OAuth)** = `https://ugnidrddovpsykhenczb.supabase.co/auth/v1/callback`
- 이 URL이 1번의 **Return URLs**와 정확히 일치해야 함

## 5. 검증

1. 웹 `/login` → **Apple로 계속하기** 클릭
2. Apple 로그인 시트 → 기존 Apple ID로 로그인
3. **같은 이메일의 기존 계정으로 로그인되는지** 확인 (새 계정이 생기면 안 됨)
   - Supabase Auth → Users 에서 중복 생성 여부 확인
   - 중복 생성 시: Supabase의 "Link account" 또는 이메일 기반 자동 연결 설정 점검

---

## ⚠️ 계정 연결 주의 (가장 중요)

codex 감사(H-04)의 핵심은 **"기존 Apple 회원이 새 계정 생성 없이 같은 계정으로"** 로그인하는 것입니다.

- Supabase는 **동일 이메일**이면 provider를 자동 연결할 수 있으나, Apple **비공개 릴레이 이메일**(`xxx@privaterelay.appleid.com`) 사용자는 iOS와 웹에서 **다른 이메일로 보일 수 있음** → 별도 계정 생성 위험
- 이 경우: Primary App ID를 iOS와 동일하게(1번) 설정하면 Apple이 **같은 user identifier(sub)**를 반환 → Supabase가 동일 유저로 인식
- 테스트 시 반드시 **릴레이 이메일 계정**으로도 검증할 것

설정 완료 후, 실제 기존 Apple 회원 계정으로 웹 로그인 테스트를 꼭 거치세요.

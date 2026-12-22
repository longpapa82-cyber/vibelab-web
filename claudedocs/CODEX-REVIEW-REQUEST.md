# Codex 리뷰 요청 — iOS 구글 로그인 시 vibeLab 앱 오실행(홈 튕김) 진단

## 증상 (사용자 보고, 재현됨)
아이폰 모바일 웹(`https://vibelab.link`)에서 **구글 로그인**을 하면, 로그인 완료 시점에
**vibeLab iOS 앱이 자동 실행되고 곧바로 홈 화면으로 튕긴다.** 사용자는 웹에서 그대로
로그인·댓글 작성을 끝내고 싶어한다. (앱은 아직 이 전환을 제대로 처리 못 함.)

- 테스트 시 **앱이 설치된 상태**였다.
- 직전에 웹 AASA를 수정·배포했으나(아래 "이미 한 조치") 여전히 재현.

## 리뷰 목표
**이 오실행의 근본 원인을 코드/설정 근거로 확정**하고, 웹·앱 양쪽에서
무엇을 어떻게 고쳐야 하는지 **구체적 수정안**을 제시하라.
특히 "앱 설치 상태에서도 확실히 앱이 안 뜨게" 하는 방법.

## 반드시 교차검증할 레이어 (웹만 보지 말 것)

### A. 웹 (repo: /Users/hoonjaepark/projects/vibelab-web)
- OAuth 흐름: `apps/web/app/(auth)/GoogleButton.tsx`, `AppleButton.tsx`
  - `signInWithOAuth` 의 `redirectTo` 가 어디로 가는지
- 콜백: `apps/web/app/auth/callback/route.ts` — 세션 교환 후 어디로 redirect 하는지
  (next 파라미터가 `/post/{id}` 로 가는지)
- AASA 라우트: `apps/web/app/.well-known/apple-app-site-association/route.ts`
  (현재 applinks.details=[] 로 비워둠)
- `apps/web/middleware.ts` — .well-known 제외 matcher, 리다이렉트 여부

### B. 앱 (repo: /Users/hoonjaepark/projects/vibeLab/preview — React Native/Expo)
- `preview/app.json` — **associatedDomains**(현재 `["applinks:vibelab.link"]`),
  iOS/안드로이드 **intentFilters / deep link scheme** 설정
- 딥링크 핸들러 코드(Linking, URL scheme, expo-linking 등)가 있으면
  구글 OAuth 콜백 URL(`vibelab.link/auth/callback` 또는 `/post`)을
  가로채는지 확인
- Supabase redirect scheme(custom URL scheme)이 웹 OAuth와 충돌하는지

## 핵심 질문들 (답을 명시하라)
1. iOS가 앱을 띄우는 **정확한 트리거 URL**은 무엇인가?
   `/auth/callback` 인가 `/post/{id}` 인가, 아니면 구글→Supabase 리다이렉트 중간 URL인가?
2. 방금 AASA에서 `/post`·`/u` 를 뺐는데도 뜬다면:
   (a) iOS AASA 캐시가 안 갱신된 것인가(앱 삭제/재설치로만 해결)?
   (b) `/auth/callback` 등 **다른 경로가 여전히 AASA나 앱 설정에 매칭**되는가?
   (c) AASA가 아닌 **custom URL scheme**(예: `vibelab://`)으로 구글/Supabase가
       리다이렉트하는가?
3. 앱 재빌드 없이 **웹 설정만으로** 완전히 막을 수 있는가? 아니면 앱 쪽
   associatedDomains/intentFilters 수정+재빌드가 필수인가?
4. 가장 빠르고 확실한 수정 순서는?

## 이미 한 조치 (중복 금지, 효과만 평가)
- 웹 AASA 라우트 신설: `applinks.details=[]`(빈 배열)로 서빙, 라이브 200 + application/json 확인됨
- middleware matcher에서 `.well-known` 제외
- 커밋 52459fb, Vercel 프로덕션 배포 완료, vibelab.link 반영 확인

## 출력 규칙 (중요)
- **코드를 직접 수정하지 마라.** 어떤 파일도 편집/생성하지 말 것(이 지시서 외).
- 진단 결과를 **아래 파일 하나에만** Markdown으로 작성하라:
  `/Users/hoonjaepark/projects/vibelab-web/claudedocs/CODEX-REVIEW-RESULT.md`
- 결과 MD 구성: ① 근본원인(확정/추정 구분, 근거 파일:라인) ② 트리거 URL 분석
  ③ 레이어별 수정안(웹/앱 분리, 재빌드 필요 여부 명시) ④ 권장 수정 순서
  ⑤ 검증 방법(앱 삭제 필요 여부 등)
- 추측과 확정을 명확히 구분하고, 각 주장에 파일경로:라인 근거를 달아라.

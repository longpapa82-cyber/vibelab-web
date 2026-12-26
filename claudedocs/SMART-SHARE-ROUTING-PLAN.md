# vibeLab 스마트 공유 라우팅 고도화 계획

> 작성 2026-12-26. 사용자 지적: "웹은 경로 1개면 되지만 앱은 iOS/Android 경로가 각각 있어야 하지 않나?" → 맞음.
> 벤치마킹(Branch.io·FDL·자체호스팅 UA라우팅) + 현재 코드 상태 조사 기반.
> **결정: 스마트 라우팅 전체 적용 / Android Play Store 정식 출시됨(전제).**

---

## 1. 문제 정의 — 당신 지적이 정확한 이유

현재 공유 링크는 **`vibelab.link/post/{id}` 단일 웹 URL 1개**를 iOS·Android·데스크톱·앱설치자 **모두에게 동일하게** 줍니다.

이상적으로는 **받는 사람 환경에 따라 목적지가 달라야** 합니다:

| 받는 사람 | 이상적 목적지 | 현재 |
|-----------|--------------|------|
| iOS + 앱 설치 | 앱의 해당 작품 화면(유니버설 링크) | ❌ 웹으로 열림(AASA 꺼짐) |
| iOS + 앱 미설치 | App Store(+설치 후 그 작품) | ⚠️ 프로필만 Smart Banner, 작품은 웹만 |
| Android + 앱 설치 | 앱의 해당 작품 화면(App Links) | ❌ 웹으로 열림(assetlinks 미완) |
| Android + 앱 미설치 | **Play Store** | ❌ **분기 아예 없음** |
| 데스크톱 | 웹 페이지 | ✅ 정상 |

**🔑 공유 URL은 1개가 맞다.** 핵심은 "그 URL 1개가 똑똑해야" 한다는 것 — 공유자는 `vibelab.link/post/{id}` 하나만 뿌리고, **열리는 쪽에서 User-Agent를 감지해 알아서 분기**한다. (iOS/Android용 URL을 따로 만들어 공유자가 고르게 하는 게 아님)

---

## 2. 벤치마킹 결론 (업계 표준)

| 방식 | 비용 | 판정 |
|------|------|------|
| Branch.io / AppsFlyer OneLink (SDK) | $500/mo~ | ❌ 1인 메이커 과함 |
| Firebase Dynamic Links | — | ❌ 2025.8 **종료** |
| **자체 호스팅 스마트 라우팅** (User-Agent 302 + 유니버설/앱링크) | **$0** | ✅ **채택** — 이미 Next.js 웹·AASA·assetlinks 인프라 있음 |

**핵심 기술 사실 3가지:**
1. **iOS엔 네이티브 Smart App Banner(`apple-itunes-app` meta)가 있지만 Android엔 동등물 없음**(구글이 Chrome에서 제거). → **Android는 반드시 직접 Play Store 링크 + UA 분기 또는 JS 배너**로 처리. 이게 "iOS/Android 경로가 각각 필요"의 기술적 근거.
2. **iPad 함정**: iPadOS 13+ Safari가 데스크톱 Mac UA 전송 → 단순 감지로 iPad를 App Store로 못 보냄. `navigator.maxTouchPoints > 1 && Mac` 보조 판별 필요.
3. **2계층 구조가 정석**:
   - **(a) 유니버설/앱 링크** = 앱 **설치자**를 앱으로 직행(OS 레벨, AASA/assetlinks).
   - **(b) 스마트 배너/UA 분기** = 앱 **미설치자**를 올바른 스토어로(웹 페이지 레벨).
   - 둘은 독립적이고 **같이** 있어야 완성.

---

## 3. 현재 코드 상태 (조사 완료)

### 웹 (vibelab-web)
- 작품 공유: `PostActions.tsx` → `vibelab.link/post/{id}` (navigator.share/clipboard). **단일 URL, 분기 없음.**
- 프로필 공유: `/u/{id}` 메타만, 클라 공유버튼 있음(앱쪽). 
- Smart App Banner: **작품 페이지 제거됨**(주석: "웹에서 그대로 이용"), **프로필 페이지만 `apple-itunes-app` app-id=6841915325 (iOS only)**.
- AASA (`app/.well-known/apple-app-site-association/route.ts` + `functions/_middleware.js`): **`applinks.details: []` 빈 배열 = iOS 유니버설링크 OFF** (의도적, [[ios-universal-link-hijacks-web-oauth]] 크래시 회피).
- assetlinks.json: `package_name` OK, **`sha256_cert_fingerprints: ["REPLACE_WITH_PLAY_APP_SIGNING_SHA256"]` 미교체** = Android App Links 무효.
- site-content.ts: iOS `apps.apple.com/app/id6841915325` ✅ / **Android `url: '', status: 'coming-soon'`** = Play 링크 없음.

### 앱 (preview)
- DetailScreen/ProfileScreen 공유: `vibelab.link/post/{id}`, `/u/{id}` (Share.share, 단일 URL).
- deeplink.ts: `vibelab.link/post|u/{id}` + `vibelab://` scheme 폴백 **파싱 로직 양호**(이미 구현됨).
- app.json: `associatedDomains: []` (iOS 유니버설링크 OFF), intentFilters 미명시.
- 즉 **현재 scheme(`vibelab://`)만 동작, 유니버설/앱 링크 전부 비활성.**

---

## 4. 고도화 계획 (3 Phase)

### ⚠️ 선행: 값 2개 확보 (사용자/확인 필요)
- **P-0-a Play Store URL**: `https://play.google.com/store/apps/details?id=com.hoonjaepark.vibelab` (정식출시됐으니 이 형식, 라이브 확인 필요).
- **P-0-b assetlinks SHA-256**: Play Console → 앱 무결성 → 앱 서명 키 인증서 **SHA-256 지문**. (업로드키 아닌 **Play 앱 서명키**, [[android-google-signin-developer-error]] 함정 재현주의). 이 값으로 `assetlinks.json` placeholder 교체.

---

### Phase 1 — 앱 미설치자 스토어 분기 (가장 큰 임팩트, 리스크 0)

**목표**: 작품/프로필 페이지 방문 시 iOS→App Store·Android→Play·데스크톱→웹 유도. 유니버설링크 안 건드림(설치자 앱직행은 Phase 3).

**웹 (vibelab-web):**
1. `site-content.ts`: Android `url`을 Play Store 링크로, `status: 'live'`로.
2. **작품 페이지(`/post/[id]/page.tsx`)에 스마트 앱 유도 배너 추가**(현재 제거된 상태):
   - iOS: `apple-itunes-app` meta 복원 (app-id + app-argument=canonical URL).
   - Android: 네이티브 meta 없음 → **클라이언트 UA 감지 배너 컴포넌트**(React) 또는 StoreBadges 노출. "앱에서 보기" 버튼이 UA 보고 iOS는 App Store, Android는 Play로.
3. 공통 **스토어 분기 유틸**(`lib/device.ts`): UA + `navigator.maxTouchPoints`로 iOS/iPadOS/Android/desktop 판별(iPad 함정 처리).
4. (선택) 전용 리다이렉트 라우트 `/get` 또는 `/app/post/{id}`: UA 보고 302로 스토어 직행(순수 랜딩이 필요할 때). 1차엔 배너로 충분.

**앱 (preview):**
- 변경 없음(공유 URL 그대로 `/post/{id}`). 웹 페이지가 알아서 분기하므로 앱쪽 수정 불필요.

**검증**: iOS Safari(배너)·Android Chrome(배너→Play)·데스크톱(웹) 각각 실기기. `next build` → main 배포.

---

### Phase 2 — 공유 문구/메타 정합성 (저비용 마감)

1. 앱 DetailScreen/ProfileScreen 공유 메시지에 "앱에서 더 많은 작품" 유도 문구 보강(선택).
2. 작품/프로필 OG 카드가 스토어 분기 배너와 일관되게 보이는지 점검(이미 OG 완비).
3. `post_share`/`profile_share` 이벤트에 `platform` prop 추가해 어느 환경서 공유됐는지 계측(단 GA4·events 측정 공백은 [[vibelab-growth-master-plan]] 참고).

---

### Phase 3 — 유니버설/앱 링크 재활성화 (앱 설치자 직행, 신중)

**⚠️ 이건 과거 크래시로 일부러 끈 것**([[ios-universal-link-hijacks-web-oauth]]). 재활성화 전 **앱 딥링크 안정성 확인 필수**. 현 DetailScreen이 불완전 스냅샷({id}만)으로 크래시났던 이력 → deeplink.ts 로딩분기(28bdfcf)가 빌드에 반영된 뒤에만.

1. **iOS AASA**: `applinks.details`에 `/post/*`·`/u/*` 경로 규칙 추가(웹). app.json `associatedDomains: ["applinks:vibelab.link"]` 복원(앱). → 재빌드.
   - ⚠️ 단 OAuth 가로채기 재발 방지: 로그인 경로(`/login` 등)는 AASA에서 제외하거나 앱쪽 로딩분기 확실히.
2. **Android App Links**: assetlinks SHA-256 교체(P-0-b) + app.json intentFilters autoVerify. → 재빌드.
3. **검증**: 앱 설치 상태에서 공유링크 탭 → 앱의 해당 작품 화면 직행(iOS 메모앱 롱프레스법·Android 링크탭). 크래시 0 확인.

**순서 주의**: Phase 3은 앱 재빌드 필요(네이티브 변경). 다음 앱 빌드(iOS build26·안드vc27)와 묶어서. Phase 1·2는 웹만이라 **지금 즉시 가능**.

---

## 5. 우선순위 요약

| Phase | 내용 | 코드 | 리스크 | 시점 |
|-------|------|------|--------|------|
| **P-0** | Play URL·assetlinks SHA-256 확보 | 값 확인 | 0 | 선행 |
| **P1** | 미설치자 스토어 분기(배너+UA) | 웹만 | 낮음 | **지금 가능** |
| **P2** | 공유 문구·계측 정합 | 웹+앱(JS) | 0 | P1과 함께 |
| **P3** | 유니버설/앱링크 재활성(설치자 직행) | 웹+앱(네이티브) | **중**(크래시 이력) | 다음 앱빌드 때 |

**🔑 가장 큰 효과 = P1**. 지금 Android 미설치자가 공유링크를 눌러도 Play로 못 가는 게 가장 큰 구멍. 웹만 고치면 되고 리스크 낮음. P3(설치자 직행)는 "있으면 좋지만" 크래시 이력 있어 신중.

## 6. 측정 공백 유의
GA4 꺼짐([[vibelab-growth-master-plan]] L74)·events 앱 계측은 살아있음. 스토어 분기 효과(클릭→설치)를 수치로 보려면 GA4 복구나 Play Console 유입 리포트 병행 필요. 분기 자체는 측정과 독립적으로 사용자 경험 개선.

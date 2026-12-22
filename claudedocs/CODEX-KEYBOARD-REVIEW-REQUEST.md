# Codex 리뷰 요청 — 모바일 댓글 입력창 키보드 위치 버그 (반복 실패)

## 증상 (실기기 iOS Safari, vibelab.link, 반복 재현)
작품 상세(/post/{id})에서 댓글 입력창(textarea) 터치 시, 키보드와 입력창 위치가
**두 극단을 오가며 불안정**:
- 케이스 A: 키보드가 입력창을 **완전히 가림**(입력창이 키보드 뒤에 숨음)
- 케이스 B: 입력창이 키보드에서 **너무 멀리 떨어짐**(화면 상단 쪽에 위치)
두 케이스가 **같은 페이지에서 번갈아/혼재** 발생. 새로고침·재진입마다 다름.

목표: 입력창이 **항상 키보드 바로 위에 안정적으로** 붙게. (카톡/인스타 댓글창처럼)

## 시도했으나 모두 실패한 접근들 (반복 금지 — 왜 실패했는지 분석해줘)
1. `scrollIntoView({block:'center'})` + 고정 300ms 타이머 → 타이밍 취약, 두 극단.
2. `visualViewport.resize` 감지 후 `window.scrollBy(delta)` 계산 → 과한 스크롤(멀어짐).
3. `scrollIntoView({block:'nearest'})` → 여전히 들쭉날쭉(가려짐/멀어짐).
4. **최신(현재 코드): position:fixed 로 입력 form 을 키보드 위에 고정** +
   visualViewport 높이로 bottom 조정 → **그런데도 동일 증상 보고됨.**

## 반드시 확인할 것 (내가 놓친 지점을 찾아줘)

### A. 현재 코드가 실제로 의도대로 동작하는가
- `apps/web/app/post/[id]/CommentComposer.tsx` 현재 구현 전체 정독.
  - position:fixed 전환 로직, visualViewport resize 핸들러, kbHeight 계산식
    (`window.innerHeight - (vv.height + vv.offsetTop)`)이 iOS에서 올바른가?
  - fixed 요소의 bottom 을 kbHeight 로 주는데, **iOS Safari 에서 position:fixed
    요소가 visual viewport 가 아니라 layout viewport 기준으로 배치**되는 문제가
    있는가? (iOS 의 악명 높은 fixed + 키보드 버그). 이게 "가려짐"의 원인일 수 있음.
  - pinned 전환 시 setState 3개(pinned/kbHeight/pinnedHeight)가 리렌더·타이밍
    경쟁을 일으키는가?

### B. 레이아웃·스크롤 주체 파악 (핵심)
- 작품 상세 페이지의 **스크롤 컨테이너가 무엇인가?** body 인가, 특정 div 인가?
  - `apps/web/app/post/[id]/page.tsx`, `apps/web/app/globals.css`(html/body overflow),
    `apps/web/app/layout.tsx` 확인.
  - **html { overflow-x: clip }** 를 최근 추가함 — 이게 iOS 에서 스크롤/고정 동작에
    영향을 주는가? (clip 이 예기치 않게 컨테이닝 블록을 만드는지)
  - `.scroll-progress` 등 전역 요소나 sticky nav 가 fixed 기준을 바꾸는가?

### C. 배포/캐시 요인
- 혹시 "동일 증상"이 **이전 빌드가 캐시**된 것일 가능성? 현재 라이브
  vibelab.link 의 /post 페이지 JS 에 position:fixed 고정 로직이 실제 들어있는지
  빌드 산출물이나 라이브 JS 로 확인(가능하면). 사용자가 새로고침 안 했을 수도.

### D. 더 단순하고 견고한 대안 제시
- iOS Safari 에서 "입력창을 키보드 위에 안정적으로" 두는 **검증된 패턴**은?
  - interactive-widget=resizes-content 뷰포트 메타? (viewport meta 확인:
    `apps/web/app/layout.tsx` 또는 metadata viewport)
  - CSS 만으로? env(keyboard-inset-*)? dvh 단위?
  - position:fixed 대신 다른 방법?
  - 아니면 **아무것도 안 하고 iOS 기본 동작에 맡기는 게** 나은가?
    (내 JS 가 iOS 기본 자동스크롤을 방해하는지)

## 참고: 현재 viewport meta 확인
`apps/web/app/layout.tsx` 의 viewport 설정(interactive-widget 유무)을 반드시 확인.
interactive-widget=resizes-content 가 없으면 iOS 에서 키보드가 콘텐츠를 안 밀어
고정 로직과 충돌할 수 있음.

## 출력 규칙 (중요)
- **코드를 직접 수정하지 마라.** 어떤 파일도 편집/생성 금지(이 지시서 외).
- 진단·대안을 **아래 파일 하나에만** Markdown 으로:
  `/Users/hoonjaepark/projects/vibelab-web/claudedocs/CODEX-KEYBOARD-REVIEW-RESULT.md`
- 구성: ① 현재 코드의 실제 결함(확정/추정 구분, 파일:라인 근거) ② 왜 두 극단이
  공존하는지의 메커니즘 ③ iOS fixed+키보드 특성 분석 ④ 권장 해법(코드 스케치 포함,
  가장 견고한 것 1개 + 대안) ⑤ 검증 방법.
- 추측과 확정을 명확히 구분하고 각 주장에 파일경로:라인 근거.

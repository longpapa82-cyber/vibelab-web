# Codex 리뷰 요청 — 고정 댓글 바, 스크롤(overscroll bounce) 시 뒤 콘텐츠 비침

## 증상 (iOS Safari, vibelab.link/post/{id}, 반복)
댓글 입력창 포커스 → 입력 바가 키보드 위에 position:fixed 로 고정됨(이건 잘 됨).
그 상태에서 **댓글/페이지를 위아래로 당기거나 올리면(overscroll bounce)**, 고정
입력 바 주변(바 위 입력창 옆, 바 아래 버튼 줄 주변)으로 **뒤 콘텐츠(태그·작품 설명·
다른 댓글)가 순간적으로 비쳐 보임.** 스크롤이 멈추면 정상.

## 현재 구현 (라이브 반영 확인됨, 캐시 아님)
- `apps/web/app/post/[id]/CommentComposer.tsx`:
  - 포커스 시 form 에 `cm-composer--pinned` 클래스. visualViewport 로 키보드 높이
    계산해 `paddingBottom = 12 + bottomOffset` 인라인 적용(vv.resize/scroll + window
    scroll/resize 를 rAF 로 구독해 매 프레임 갱신).
- `apps/web/app/post/[id]/post.css` 라이브 실측:
  ```css
  .cm-composer--pinned{position:fixed;left:0;right:0;bottom:0;z-index:50;margin:0;
    padding:14px var(--space-gutter) 12px;background:#ffffff;
    border-top:1px solid var(--color-border);box-shadow:0 -10px 30px -8px rgb(15 18 25/.18)}
  ```
  (이전엔 bottom:bottomOffset + ::after 로 아래를 메웠으나 스크롤 중 어긋나 비침 →
   bottom:0 + padding-bottom 방식으로 바꿨는데도 overscroll bounce 시 여전히 비침.)
- `apps/web/app/globals.css`: html{overflow-x:clip}, body 에 overscroll-behavior 설정 없음.

## 반복 실패한 접근 (왜 iOS bounce 를 못 막는지 분석)
1. bottom:bottomOffset + ::after(100vh 흰색)로 바 아래 메움 → 스크롤 중 어긋남.
2. bottom:0 + padding-bottom(키보드 높이) → 배경이 바닥까지 꽉 참. 그래도 bounce 시 비침.

## 확인·분석 요청
1. **근본 원인**: iOS Safari 에서 overscroll(rubber-band) bounce 중 position:fixed 요소가
   어떻게 동작하는가? body 가 늘어나며 fixed 바가 잠깐 밀리는가? visualViewport scroll
   이벤트가 bounce 프레임을 못 따라가는가? 정확한 메커니즘을 파일:라인 근거와 함께.
2. **globals.css 의 `overflow-x: clip`(html)이 이 bounce/fixed 동작에 영향을 주는가?**
   (루트 overflow 전파 특성). 영향 있으면 어떻게.
3. **검증된 해법**(견고한 것 1개 + 대안). 특히:
   - `overscroll-behavior: none`(body/html)로 bounce 차단 — 전역 영향(피드 무한스크롤 등)과
     iOS 지원·실제 효과. body 와 html 중 어디에, y축만인지.
   - fixed 대신 다른 배치(sticky? 문서 스크롤 잠금 + 패널?)가 더 나은가.
   - padding-bottom 방식 유지하면서 bounce 비침만 막는 CSS/JS.
   - 전역 변경 없이 이 페이지(/post)에서만 적용하는 방법.
4. **전역 overscroll-behavior 변경이 피드 무한스크롤, pull-to-refresh, 다른 페이지에
   주는 부작용**과 그 수용 가능성.

## 출력 규칙
- 코드 직접 수정 금지(이 지시서 외 파일 편집·생성 금지).
- 결과는 `/Users/hoonjaepark/projects/vibelab-web/claudedocs/CODEX-SCROLL-BLEED-RESULT.md`
  한 파일에만 Markdown.
- 구성: ①근본 메커니즘(확정/추정 구분, 파일:라인·근거) ②overflow-x:clip 영향 ③해법
  (코드 스케치, 가장 견고 1개+대안, 전역 부작용 명시) ④검증 방법.
- 추측/확정 구분, 각 주장에 근거.

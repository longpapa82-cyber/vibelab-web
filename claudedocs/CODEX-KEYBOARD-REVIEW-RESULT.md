# iOS Safari 댓글 입력창 위치 문제 진단

작성: 2026-12-22. 검토 HEAD: `43ac2b2ffcea130375814b729a9855106e195b49`.

**가장 직접적인 결함은 `fixed`라는 속성 자체보다, 움직이는 visual viewport의 하단 간격을 키보드 높이로 오인하고 그 값으로 배치 방식까지 전환하는 제어 로직이다.** `offsetTop`을 읽으면서 `scroll` 이벤트를 놓치므로, 정상적인 뷰포트 동작만으로도 가려짐과 큰 간격을 모두 만들 수 있다. iOS의 포커스 자동 이동과 이벤트 지연이 이 결함을 증폭할 가능성이 높다. 근거: [CommentComposer.tsx:44](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:44), [CommentComposer.tsx:56](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:56).

**권장안은 댓글 작성용 독립 패널이다.** 패널 전체를 visual viewport의 실제 사각형에 맞추고, 댓글 목록만 내부 스크롤시키며, 입력 폼은 패널의 마지막 일반 레이아웃 행으로 둔다. 키보드 높이 추정에 따라 textarea를 문서 흐름과 fixed 사이로 옮기지 않는다. iOS 대응 문서 스크롤 잠금·포커스 관리는 검증된 overlay 구현을 이용한다. 구체적인 설계와 코드 스케치는 4절에 있다.

검토 범위와 확실성:

- **확정 — 소스/응답:** 저장소 코드·기존 빌드·Git 이력과 공개 라이브 HTML/JS/CSS를 읽어 확인했다. 프로젝트 코드는 수정하지 않았고, 새 빌드도 실행하지 않았다.
- **확정 — 조건부 계산:** 아래 수치 예시는 현재 코드의 수학적 반례다. 실기기에서 측정한 수치가 아니다.
- **유력 추정:** 보고된 실기기 증상을 만드는 이벤트 순서와 브라우저 자동 이동의 조합. 실제 사용자 기기에서 이벤트 로그를 확보하지 않았으므로 하나의 실행 경로로 확정하지 않는다.
- **미확인:** 문제 기기의 정확한 iOS/Safari 버전, 로그인 상태의 실제 DOM 좌표, 키보드 종류, 포커스 시 확대 여부. 이 환경에서는 실기기 키보드를 직접 재현하지 않았다.

## 1. 현재 코드의 실제 결함과 레이아웃

### 1.1 결함 우선순위

| 우선순위 | 판정 | 발견 사항과 영향 | 코드 근거 |
| --- | --- | --- | --- |
| P0 | 확정 | `innerHeight - (vv.height + vv.offsetTop)`은 **현재 layout viewport 하단과 visual viewport 하단의 차이**다. 물리적인 키보드 높이가 아니다. 이 차이가 150 미만이면 키보드가 열려 있어도 fixed를 해제한다. | [CommentComposer.tsx:14](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:14), [CommentComposer.tsx:43](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:43) |
| P0 | 확정 | `vv.offsetTop`은 viewport 이동으로 변하지만 `vv.resize`만 구독한다. `vv.scroll`에 의한 변화는 반영되지 않아 `bottom`이 오래된 값으로 남는다. `window.resize`도 구독하지 않는다. | [CommentComposer.tsx:44](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:44), [CommentComposer.tsx:56](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:56) |
| P1 | 확정 | 포커스/작성 세션과 무관하게 모든 viewport resize가 pinned를 결정한다. `document.activeElement` 검사, 폼 내부 포커스 검사, `vv.scale` 고려가 없다. 확대를 키보드로 오인하거나 다른 입력의 키보드에 반응할 수 있다. | [CommentComposer.tsx:38](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:38), [CommentComposer.tsx:103](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:103) |
| P1 | 확정 | 리스너를 붙인 뒤 초기 측정을 하지 않으며 `onFocus`에서도 측정하지 않는다. 이미 키보드가 열린 상태로 마운트되거나, blur로 unpin된 뒤 resize 없이 재포커스하면 재고정 기회가 없다. | [CommentComposer.tsx:56](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:56), [CommentComposer.tsx:60](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:60), [CommentComposer.tsx:103](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:103) |
| P1 | 확정 / 증상 기여 추정 | 키보드 resize 도중 폼을 흐름 배치에서 fixed로 바꾸고 폭·padding도 바꾼다. Safari가 처음 포커스한 위치와 나중 위치가 달라진다. 명시적인 `scrollBy`를 없앴어도 Safari의 caret 노출용 자동 이동과 경쟁할 수 있다. | [CommentComposer.tsx:95](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:95), [post.css:113](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/post.css:113), [post.css:118](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/post.css:118) |
| P1 | 확정 / 클릭 실패 여부 미확인 | textarea의 `blur` 즉시 fixed를 해제한다. blur는 키보드가 완전히 닫혔다는 신호가 아니다. 제출 버튼으로 포커스가 옮겨도 폼이 원래 문서 위치로 이동할 수 있어 버튼 클릭과 위치 복귀가 충돌할 위험이 있다. 이후 resize가 폼을 다시 pin할 수도 있다. | [CommentComposer.tsx:60](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:60), [CommentComposer.tsx:107](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:107), [CommentComposer.tsx:116](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:116) |
| P2 | 확정 | `setPinned` updater 안에서 DOM을 측정하고 `setPinnedHeight`를 호출한다. updater가 순수하지 않다. 측정과 상태 변경은 updater 밖에서 해야 한다. | [CommentComposer.tsx:47](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:47) |
| P2 | 확정 / 이동량 미측정 | placeholder는 `offsetHeight`만 복제한다. 기존 `margin-bottom:1.25rem`은 포함하지 않고, pinned 폼의 추가 padding·바뀐 폭·에러 문구·사용자 resize 이후 높이도 계속 추적하지 않는다. “같은 공간을 완벽히 보존한다”는 보장이 없다. | [CommentComposer.tsx:48](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:48), [CommentComposer.tsx:96](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:96), [post.css:114](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/post.css:114), [post.css:124](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/post.css:124) |

`offsetTop`의 정의와 `resize`/`scroll`이 별개라는 점은 [MDN VisualViewport](https://developer.mozilla.org/en-US/docs/Web/API/VisualViewport)에 명시되어 있다. 따라서 “resize만 받으면 위치도 갱신된다”는 전제는 성립하지 않는다.

**setState 3개가 곧 3회 paint 또는 원인 확정은 아니다.** 이 프로젝트는 React 19를 사용한다([package.json:24](/Users/hoonjaepark/projects/vibelab-web/apps/web/package.json:24)). React는 업데이트를 배치 처리하며 updater 순수성을 요구한다. Strict Mode의 updater 재호출은 개발 모드 현상이므로 이것만으로 라이브 오류를 설명하면 안 된다. 확인된 문제는 updater의 부작용이며, 더 직접적인 원인은 서로 다른 이벤트 시점의 viewport 값과 배치 전환이다. [React useState 문서](https://react.dev/reference/react/useState).

### 1.2 실제 스크롤 주체와 fixed의 조상

소스의 DOM 구조는 다음과 같다. `AuthProvider`는 별도 DOM 래퍼를 만들지 않는다.

```text
html
└─ body                         ← 문서/루트 세로 스크롤
   ├─ .scroll-progress          ← 형제 요소
   ├─ nav.nav                   ← sticky, 형제 요소
   └─ main.pd
      ├─ article.pd-card        ← overflow:hidden, 댓글의 조상이 아님
      └─ section.pd-comments
         └─ div                 ← CommentsSection, overflow/높이 제한 없음
            ├─ h2
            ├─ placeholder     ← pinned일 때만
            ├─ form.cm-composer
            └─ .cm-list         ← 댓글 목록, composer의 형제
```

근거: [layout.tsx:31](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/layout.tsx:31), [providers.tsx:47](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/providers.tsx:47), [page.tsx:93](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/page.tsx:93), [page.tsx:134](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/page.tsx:134), [CommentsSection.tsx:59](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentsSection.tsx:59), [post.css:2](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/post.css:2), [post.css:104](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/post.css:104).

**소스 기준 결론:** 세로 스크롤을 소유하는 특정 div는 없다. 표준 모드 문서의 `document.scrollingElement`는 통상 `document.documentElement`이며, 현재 페이지는 `window`/문서 스크롤 구조다. 실제 기기의 `document.scrollingElement` 값은 5절의 측정으로 최종 확인한다. “body 스크롤”이라는 통칭과 실제 DOM scrollingElement를 구별해야 한다.

**`html { overflow-x: clip }`에 대한 정확한 판단:**

- 일반 요소의 `overflow:clip`은 scroll container나 새 formatting context를 만들지 않는다. 그 속성만으로 fixed의 containing block이 생기지도 않는다. [MDN overflow-x](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/overflow-x), [MDN containing block](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Display/Containing_block).
- 하지만 **루트 html은 특별하다.** root overflow가 viewport에 전파되고, viewport에 적용된 `clip`은 `hidden`, `visible`은 `auto`로 해석된다. 현재 x는 clip, y는 별도 지정이 없으므로 “일반 div의 clip이니 루트 viewport에도 아무 영향이 없다”는 설명은 부정확하다. 다만 이 규칙은 새 div나 transformed containing block을 만든다는 뜻은 아니다. [CSS Overflow §3.1.4](https://drafts.csswg.org/css-overflow-3/#overflow-propagation).
- 따라서 이 설정은 가로 clipping 및 iOS root scrolling과의 상호작용을 A/B 확인할 대상이다. **현재 세로 키보드 버그의 주원인으로 확정할 근거는 없다.** 근거: [globals.css:9](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/globals.css:9), [globals.css:27](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/globals.css:27).

`.scroll-progress`에는 transform이 있고 nav에는 `backdrop-filter`가 있지만 둘 다 composer의 조상이 아니다. 따라서 이들이 composer의 fixed 기준을 바꾼다는 가설은 현재 DOM 구조와 맞지 않는다. z-index는 그리기 순서이지 키보드나 viewport 좌표 문제의 해결책이 아니다. 근거: [layout.tsx:33](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/layout.tsx:33), [globals.css:139](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/globals.css:139), [nav.css:1](/Users/hoonjaepark/projects/vibelab-web/apps/web/components/nav.css:1).

### 1.3 글자 크기와 “바로 위”의 의미

`.cm-input`은 `font-size:0.95rem`이다. html 기본 글자 크기가 16px인 설정에서는 **15.2px**다. body의 `--text-body:1.0625rem`은 이 rem 계산 기준을 17px로 바꾸지 않는다. 근거: [post.css:132](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/post.css:132), [globals.css:32](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/globals.css:32), [tokens.css:69](/Users/hoonjaepark/projects/vibelab-web/packages/ui-tokens/tokens.css:69).

**16px 미만은 점검해야 하지만, 이 사이트에서 자동 확대가 반드시 발생한다고 확정하지 않는다.** 전통적으로 16px 이상의 입력 글자는 iPhone 포커스 확대를 피하는 방어책이다. 그런데 직접 확인한 WebKit 소스에는 `16 / fontSize`로 구한 확대 변화가 10% 미만이면 확대를 생략하는 분기도 있다. 15.2px의 약 5.3% 변화는 그 구현에서는 생략될 수 있다. 사용자 기기의 출시 WebKit과 이 소스가 같은지는 미확인이다. [WebKit WKWebViewIOS.mm:1873](https://github.com/WebKit/WebKit/blob/3de4f946cf53b1f88df17c7b722af71de20d892c/Source/WebKit/UIProcess/API/ios/WKWebViewIOS.mm#L1873).

따라서 `font-size:max(16px,1rem)`은 권장하되, 이것을 단독 근본 해결책으로 제시하지 않는다. `getComputedStyle(textarea).fontSize`와 `visualViewport.scale`을 함께 기록해야 한다. `maximum-scale=1`이나 `user-scalable=no`로 사용자 확대를 막는 방향은 필요하지 않다.

또 현재 코드가 맞추려는 하단은 **textarea가 아니라 전체 form의 바깥 경계**다. textarea 아래에는 `margin-top:8px`인 제출 행, 버튼 높이, 폼 하단 `10px + safe-area-inset-bottom`이 있다. 그래서 form이 정확히 붙어도 textarea와 키보드 사이에는 설계상 간격이 생긴다. 이 간격과 화면 상단으로 멀어지는 좌표 오류를 분리해야 한다. 근거: [CommentComposer.tsx:115](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:115), [post.css:124](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/post.css:124), [post.css:145](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/post.css:145).

CSS 주석의 “고정 상태에선 textarea 높이를 1줄로 낮춤”도 실제 구현과 다르다. `rows={2}`는 유지되고 pinned CSS는 `resize:none`만 적용한다. 근거: [CommentComposer.tsx:109](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:109), [post.css:141](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/post.css:141).

### 1.4 배포·캐시 확인 결과

2026-12-22 10:43:43 UTC(19:43:43 KST) 공개 페이지를 새 HTTP 요청으로 확인했다. 요청에는 `Cache-Control:no-cache`를 사용했고, 로그인 쿠키는 사용하지 않았다.

| 확인 대상 | 실제 결과 |
| --- | --- |
| [확인한 라이브 상세 페이지](https://vibelab.link/post/49e3a3ac-6aab-4d7d-84a5-f5c9efee7f76) | HTML viewport는 `width=device-width, initial-scale=1`. 응답 `X-Vercel-Cache:MISS`, `Age:0`, `Cache-Control:private, no-cache, no-store, max-age=0, must-revalidate`. |
| [라이브 상세 JS](https://vibelab.link/_next/static/chunks/app/post/%5Bid%5D/page-186774815d7a2409.js), 1행 | `window.visualViewport`, `innerHeight-(e.height+e.offsetTop)`, `t>=150`, resize만 구독, `cm-composer--pinned`, `style:{bottom:j}`가 모두 존재한다. |
| [라이브 상세 CSS](https://vibelab.link/_next/static/css/4bc6cc31da8e9867.css), 1행 | `.cm-composer--pinned{position:fixed;...}`와 `.cm-input{...font-size:.95rem...}`가 존재한다. |
| [라이브 전역 CSS](https://vibelab.link/_next/static/css/c3ee8c37d65461cb.css), 1행 | `html{-webkit-text-size-adjust:100%;overflow-x:clip}`가 존재한다. |
| 로컬 기존 빌드 | [page-d29128b011d1f855.js:1](/Users/hoonjaepark/projects/vibelab-web/apps/web/.next/static/chunks/app/post/[id]/page-d29128b011d1f855.js:1)은 **이전 scrollBy 방식**이다. [BUILD_ID:1](/Users/hoonjaepark/projects/vibelab-web/apps/web/.next/BUILD_ID:1)은 `VGqa-4_A14uy8ErMIGy5_`. 로컬 `.next`를 현재 소스나 라이브와 동일한 빌드로 간주하면 안 된다. |

**확정:** 확인한 라이브 응답에는 최신 fixed 방식이 배포되어 있다. **미확인:** 사용자에게 이미 열려 있던 탭의 이전 JS, BFCache 복원, 다른 시각/배포의 응답. 따라서 “배포가 안 된 것”은 주된 설명에서 제외하되 사용자 탭의 chunk URL은 확인할 가치가 있다. 비로그인 HTML에는 실제 textarea가 없으므로 이 HTTP 검사는 로그인 후 입력 동작을 검증한 것이 아니다.

## 2. 왜 두 극단이 같은 페이지에서 공존하는가

### 2.1 현재 식은 조건부로 맞지만, 키보드 판정에 재사용하면 틀린다

변수를 다음처럼 둔다. 단위는 모두 CSS px다.

```text
H = window.innerHeight
V = visualViewport.height
O = visualViewport.offsetTop
B = H - (V + O)                  // 현재 코드가 kbHeight라고 부르는 값
```

fixed containing block 높이가 H이고, 그 기준과 측정값이 같은 시점의 layout viewport를 나타낸다고 가정하면:

```text
form.bottom = H - B = O + V
```

따라서 **`- offsetTop` 자체가 잘못된 부호는 아니다.** 이 전제에서는 보이는 영역의 하단에 form을 맞추는 올바른 변환이다. fixed에 `scrollY`를 추가하거나 `offsetTop`을 무조건 제거하는 것은 다른 좌표계를 섞는 수정이다. 문제는 전제의 확인 없이 B를 키보드 높이로 취급하고, B 변화 전체를 추적하지 않는 데 있다. 코드 근거: [CommentComposer.tsx:44](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:44), [CommentComposer.tsx:101](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:101).

### 2.2 브라우저 자체 버그가 없어도 성립하는 반례

아래는 실제 기기 측정값이 아닌, 위 식으로 계산한 예시다. H=800, V=480으로 고정한다.

| 순서 | O | 필요한 B | 저장된 bottom | 결과 |
| --- | ---: | ---: | ---: | --- |
| resize에서 처음 pin | 0 | 320 | 320 | form 하단 480, 보이는 영역 하단 480: 일치 |
| 이후 viewport가 scroll/pan | 160 | 160 | 320 | form 하단 480, 보이는 영역 하단 640: **160px 떠 있음** |
| O=160인 시점에 resize가 와 갱신 | 160 | 160 | 160 | 다시 일치 |
| 이후 viewport가 반대로 scroll/pan | 0 | 320 | 160 | form 하단 640, 보이는 영역 하단 480: **160px 가려짐** |

이때 `gap = visibleBottom - formBottom = 저장된 B - 현재 필요한 B`다. 양수는 뜨는 간격, 음수는 가려지는 양이다. `resize` 없이 O만 바뀌면 현재 코드는 이 두 방향 모두 놓친다. 근거: [CommentComposer.tsx:41](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:41), [CommentComposer.tsx:56](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:56).

같은 H=800, V=480에서 O=180이면 B=140이다. **키보드 때문에 V가 줄어든 상태인데도 `kb >= 150`이 거짓이 되어 unpin한다.** 이후 일반 문서 흐름의 폼을 Safari가 어디까지 자동으로 이동했느냐에 따라 가려지거나 멀어질 수 있다. B는 키보드 존재 여부와 일대일 대응하지 않는다는 확정적인 반례다.

### 2.3 실기기에서 예상되는 증폭 경로 — 유력 추정

1. textarea 터치로 Safari가 포커스·caret 노출을 위해 문서 또는 visual viewport를 이동한다.
2. 키보드 애니메이션, 주소창 상태, 가능한 확대에 따라 V와 O가 서로 다른 시점에 바뀐다.
3. 코드가 어떤 resize에서 B를 읽고 form을 fixed로 전환한다. 입력 대상의 위치·폭·높이가 바뀐다.
4. Safari의 뒤늦은 이동이나 사용자 pan으로 O가 다시 바뀌지만 bottom은 갱신되지 않는다.
5. 추가 resize가 오면 150 임계값의 어느 쪽이냐에 따라 form이 다시 문서 흐름으로 돌아가거나 고정된다.

새로고침/재진입 시 복원 스크롤, 주소창 접힘 여부, 기존 확대 상태가 달라지면 같은 소스에서도 최종 결과가 달라질 수 있다. 이것은 **현 코드 및 알려진 브라우저 동작으로 설명 가능한 경로**이며, 사용자 기기의 실제 순서는 5절 로그로 확인해야 한다. [WebKit 265578: 주소창 상태에 따른 viewport 갱신 지연](https://bugs.webkit.org/show_bug.cgi?id=265578).

### 2.4 이전 스크롤 접근도 실패하기 쉬웠던 이유

| 접근 | 진단 및 근거 |
| --- | --- |
| `scrollIntoView({block:'center'})` + 300ms | center는 키보드 경계에 붙이는 명령이 아니며, 300ms는 Safari의 viewport 갱신 완료 신호가 아니다. 과거 `52459fb`의 `apps/web/app/post/[id]/CommentComposer.tsx:75`에 있는 300ms center는 VisualViewport 미지원 fallback이었다. 지시서의 더 이른 시도와 이 버전을 혼동하지 않는다. |
| `resize`마다 smooth `scrollBy(delta)` | 이동 중인 대상과 viewport에서 계산한 delta를 또 다른 비동기 스크롤에 적용한다. Safari의 자동 이동이 이후 이어지면 과보정된다. 과거 `04be93b`의 같은 파일 59행부터 이 방식이 확인된다. |
| `scrollIntoView({block:'nearest'})` | 최소 노출과 키보드 바로 위 도킹은 서로 다른 목표다. 이미 보이는 것으로 판정되면 움직이지 않고, 움직여도 Safari의 후속 이동을 막지 않는다. 과거 `5ad19d3`의 같은 파일 42행부터 확인된다. |
| 과거 리스너 관리 | 위 과거 버전들은 렌더마다 새 `onViewportResize` 함수를 만든 뒤 onFocus에서 현재 함수만 remove/add한다. 입력값 변경 등으로 렌더 후 재포커스하면 이전 함수가 남을 수 있고, `useEffect([])` cleanup은 최초 함수만 기억한다. 중복 스크롤을 증폭할 구조적 결함이다. `04be93b`의 같은 파일 36행, 59행, 75행 및 `5ad19d3`의 34행, 42행, 58행. **현재 버전은 effect 내부에 핸들러를 선언하므로 이 과거 리스너 결함은 해당하지 않는다.** |

현재도 제출 성공 후에는 [CommentsSection.tsx:27](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentsSection.tsx:27)의 smooth center 스크롤이 남아 있다. 삭제 후에는 [CommentsSection.tsx:48](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentsSection.tsx:48)의 `window.scrollTo`도 있다. **첫 포커스 증상의 직접 원인은 아니지만**, 등록/삭제 직후에는 “앱이 스크롤을 전혀 건드리지 않는다”는 전제가 성립하지 않는다.

## 3. iOS fixed·키보드와 viewport 기능의 실제 범위

### 3.1 기본 동작과 WebKit 버그를 분리해야 한다

기본적인 mobile Safari 키보드 동작에서는 visual viewport가 줄어도 layout viewport는 같은 방식으로 줄지 않는다. `position:fixed;bottom:0`은 자동으로 키보드 상단을 뜻하지 않는다. 이 차이 자체는 단순한 Safari 구현 오류라고 부를 수 없는 viewport 모델의 차이다. [Chrome 개발자 문서의 iOS 비교](https://developer.chrome.com/blog/viewport-resize-behavior).

그 위에 WebKit의 별도 문제도 존재한다. [WebKit 191204](https://bugs.webkit.org/show_bug.cgi?id=191204)는 키보드 중 fixed 및 viewport 좌표 불일치의 오래된 보고이고, [265578](https://bugs.webkit.org/show_bug.cgi?id=265578)는 주소창이 펼쳐졌을 때 visual viewport 갱신이 키보드 애니메이션 끝까지 늦는 보고이며, [292603](https://bugs.webkit.org/show_bug.cgi?id=292603)은 키보드·safe area와 관련된 루트 하단 공백 보고다.

이 보고들은 **그 종류의 버그가 존재한다는 근거**이지, 사용자의 미확인 Safari 버전이 모두 같은 버그를 가진다는 증거가 아니다. 현재 식대로라면 맞아야 하는데 실제 `form.getBoundingClientRect()`가 맞지 않는 경우에만 fixed 기준/합성 문제를 별도 후보로 좁혀야 한다. 현재는 JS 논리 결함부터 설명력이 충분하다.

`fixed`를 `absolute`로 한 단어만 바꾸거나 `translateZ(0)`을 추가하는 것도 일반 해법은 아니다. absolute에는 문서 좌표가 필요하고, transform은 containing block을 새로 만들어 문제를 바꿀 수 있다. 4절의 absolute 예시는 **문서 좌표·루트 스크롤·입력 세션을 함께 정리한 패널 설계**다.

### 3.2 viewport meta 확인: 없음. 그러나 한 줄 추가로 해결되지는 않는다

[layout.tsx:18](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/layout.tsx:18)의 metadata에는 title/description만 있고, 별도 `export const viewport` 또는 `generateViewport`가 없다. `/post` 경로에 추가 layout/head 파일도 없었다. 라이브 HTML에서 직접 확인한 값은 다음과 같다.

```html
<meta name="viewport" content="width=device-width, initial-scale=1"/>
```

**확정:** `interactive-widget`와 `viewport-fit=cover` 모두 현재 응답에 없다. 요청서의 “resizes-content가 없어서 무조건 충돌한다”는 진단은 성립하지 않는다. 기본 resizes-visual 모델에 맞춰 설계해도 정상 구현이 가능하기 때문이다.

**2026-12-22 조회 기준 최신 지원 상태를 구분해야 한다.** MDN compatibility data는 `interactive-widget` 및 `resizes-content`의 Safari 지원 시작을 **27.3**으로 기재한다. WebKit 이슈도 구현 완료 상태이며 개발자 댓글은 27.3 beta를 구현 버전으로 지목한다. 따라서 “Safari에서는 영원히 미지원”이라는 과거 설명을 그대로 적용할 수 없다. 반대로 미지원 구버전에는 효과가 없고, 같은 이슈에는 resizes-content의 동작 문제 보고도 있다. 사용자의 OS 버전은 제공되지 않았다. [MDN compatibility data](https://github.com/mdn/browser-compat-data/blob/main/html/elements/meta/name/viewport/interactive-widget.json), [WebKit 259770](https://bugs.webkit.org/show_bug.cgi?id=259770#c11).

지원되는 환경에서 resizes-content가 실제로 작동하면 H도 V와 함께 줄어 B가 0에 가까워진다. **현재 코드는 이때 “키보드 없음”으로 판단해 pinned를 해제한다.** 그러므로 meta만 추가하고 현재 state machine을 유지하는 변경은 완결된 해결책이 아니다. 근거: [CommentComposer.tsx:44](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:44). `interactive-widget`의 각 모드 의미는 [MDN viewport 문서](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/meta/name/viewport)에 설명되어 있다.

| 후보 | 판단 |
| --- | --- |
| `interactive-widget=resizes-content` + 일반 flex/grid footer | 지원 버전/실제 resize 동작을 검증한 환경에서는 가장 단순한 개선 경로. iOS 전체 지원 범위의 단독 해법으로 삼지 않는다. |
| `100dvh`/`100svh`/`100vh` | 주소창 변화와 키보드에 의한 visual viewport 감소는 같은 문제가 아니다. 기본 resizes-visual에서 `100dvh`만으로 키보드 위 높이를 보장하지 못한다. 지원되는 resizes-content에서는 달라질 수 있다. |
| `env(keyboard-inset-height)` / VirtualKeyboard API | 조회한 compatibility data에서 Safari 미지원이다. `env()`나 safe-area 지원과 혼동하면 안 된다. [VirtualKeyboard 지원표](https://github.com/mdn/browser-compat-data/blob/main/api/VirtualKeyboard.json), [keyboard-inset 변수 지원표](https://github.com/mdn/browser-compat-data/blob/main/css/types/env.json). |
| `env(safe-area-inset-bottom)` | 홈 인디케이터 등의 안전 여백이며 키보드 높이가 아니다. 현재 CSS처럼 키보드 위 form에 무조건 더하면 값이 남는 환경에서 추가 간격이 생긴다. 현재 viewport-fit은 기본값이므로 실제 값이 0일 가능성도 있고, 측정 없이 34px 등의 고정 공백을 단정하면 안 된다. 근거: [post.css:124](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/post.css:124). |
| 아무 JS 없이 일반 textarea 유지 | 일반 댓글 폼을 읽고 쓰는 UX에는 좋은 최소 대안. 브라우저가 caret을 보이게 하는 동작에 맡길 수 있지만 **항상 키보드 바로 위에 도킹**하는 요구까지 보장하지 않는다. |

## 4. 권장 해법: visual viewport에 맞춘 댓글 패널

### 4.1 가장 견고한 선택과 검증 근거

**모바일 작성 세션 동안 댓글 전용 패널을 열고, 패널은 보이는 viewport 사각형을 따라가며, 폼은 패널 안에서 항상 같은 일반 레이아웃 행에 둔다.** 이는 현재의 긴 문서 중간 textarea를 키보드가 올라오는 도중 fixed로 바꾸는 방식과 배치 수명주기가 다르다.

실제 적용 사례로 Adobe React Spectrum/React Aria는 iOS 입력 tray가 키보드에 가려지던 문제에 visual viewport 기반 크기 계산을 사용하고, 별도로 문서 스크롤을 막으면서 tray 내부 스크롤을 유지한 과정을 공개했다. **검증된 것은 이 구성 원칙**이다. 그 사례가 이 프로젝트의 아래 코드 조합까지 검증했다는 뜻은 아니다. [Adobe의 iOS tray 구현 사례](https://react-aria.adobe.com/blog/building-a-combobox).

현재 React Aria 소스도 모바일 WebKit에서는 `overflow:hidden`만으로 충분하지 않아 touch/포커스 처리를 함께 수행한다. 내부 스크롤 경계와 선택·핀치 확대를 고려하므로 직접 `touchmove` 전체를 막는 짧은 코드로 대체하지 않는 편이 낫다. 사용할 라이브러리의 **출시 버전**을 고정하고 해당 iOS 지원 범위를 검증해야 한다. [usePreventScroll 구현](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/overlays/usePreventScroll.ts).

현재 프로젝트에는 이 라이브러리가 설치되어 있지 않다([package.json:15](/Users/hoonjaepark/projects/vibelab-web/apps/web/package.json:15)). 아래는 도입을 전제로 한 설계 스케치이며 이번 검토에서 설치·수정·동작 검증하지 않았다.

### 4.2 반드시 함께 지킬 설계 조건

1. **키보드 존재 대신 작성 세션으로 패널 수명을 결정한다.** 열기 버튼/작성 진입 → 패널 열기 → 입력 포커스 순서다. 열린 세션 안에서는 blur, 예측 입력 행 변화, emoji 전환, 150px 임계값으로 폼을 다시 문서에 넣지 않는다. 닫기/명시적 완료로 세션을 종료한다.
2. **실제 textarea는 하나이고, 포커스 후 DOM 위치나 key를 바꾸지 않는다.** body 직속 portal에 패널을 먼저 마운트하고 측정한 뒤 포커스한다. 포커스된 textarea를 그때 portal로 옮기는 방식은 재마운트·포커스 손실을 만들 수 있다.
3. **문서 스크롤 잠금과 포커스 관리는 한 overlay 계층이 소유한다.** iOS 대응 구현을 사용하고, 닫을 때 이전 스크롤·포커스를 복원한다. 폼이나 댓글 목록 이벤트에서 동시에 window 스크롤을 보정하지 않는다. 현재 성공/삭제 스크롤도 패널 내부 목록 대상으로 바꿔야 한다([CommentsSection.tsx:27](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentsSection.tsx:27), [CommentsSection.tsx:48](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentsSection.tsx:48)).
4. **좌표를 한 체계로 유지한다.** 아래 예시는 fixed를 쓰지 않고 문서 기준 absolute frame을 `vv.pageLeft/pageTop/width/height`에 맞춘다. 따라서 `offsetTop`만 넣지 않는다. 반대로 fixed frame을 택한다면 layout 기준 offset을 사용해야 한다. 두 방식을 혼합하지 않는다.
5. **조상 좌표계를 확인한다.** 아래 absolute frame은 initial containing block을 기준으로 한다. body/html/portal 래퍼에 `position:relative/fixed`, transform, contain 등으로 다른 기준을 만들지 않는다. `body{position:fixed;top:-scrollY}` 방식의 별도 잠금을 이 스케치와 섞으면 전제가 깨진다. 현재 body는 해당 속성이 없다([globals.css:27](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/globals.css:27)).
6. **패널 크기·위치만 viewport에 맞춰 갱신한다.** `vv.resize`, `vv.scroll`, window resize/scroll, 복원 진입을 읽고 rAF 한 번으로 합친다. 최초 측정도 수행한다. CSS transition/smooth scroll로 viewport 보정을 지연시키지 않는다. rAF는 이벤트 병합 수단이지 키보드 완료를 예측하는 타이머가 아니다.
7. **폼 자체는 footer 역할의 일반 flex/grid 행이다.** 목록 행에는 `min-height:0;overflow:auto`가 필요하다. 입력과 전송 버튼을 같은 행에 두면 현재의 별도 제출 행으로 생기는 간격도 제거된다. 길어진 textarea는 제한 높이 안에서 내부 스크롤하도록 한다.
8. **폰트는 최소 16px로 하고 사용자 확대는 유지한다.** 키보드 높이 추정에 scale을 섞지 않는다. 아래 frame은 viewport API의 CSS px를 그대로 사용하며 `devicePixelRatio`나 `1/scale`을 임의로 곱하지 않는다. pinch zoom 접근성과 좁아진 화면에서의 UI 배치는 별도 실기기 검증 항목이다.

### 4.3 배치 코드 스케치 — 이 보고서 안의 제안일 뿐, 프로젝트 미적용

패널 구조:

```tsx
// 개념 구조. 공개 overlay/dialog API로 scroll lock, focus scope,
// 접근성, 닫기/복귀를 통합한다. 아래 role만으로 modal이 완성되지는 않는다.
// portal은 입력에 포커스를 주기 전에 마운트한다.
createPortal(
  <section ref={frameRef} className="comment-frame"
    role="dialog" aria-modal="true" aria-labelledby="comment-title"
    tabIndex={-1}>
    <header>
      <h2 id="comment-title">댓글</h2>
      <button type="button" onClick={closeSession}>닫기</button>
    </header>
    <div className="comment-scroll">{/* 댓글 목록 */}</div>
    <form className="comment-footer" onSubmit={submit}>
      <textarea ref={textareaRef} rows={2} aria-label="댓글 입력" />
      <button type="submit">등록</button>
    </form>
  </section>,
  document.body
);
```

```css
/* portal의 조상이 별도 containing block을 만들지 않는 것이 전제 */
.comment-frame {
  position: absolute;
  box-sizing: border-box;
  margin: 0;
  z-index: 200;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  overflow: hidden;
  background: var(--color-surface);
  /* top/left/width/height는 아래 binder가 같은 viewport 표본으로 설정 */
}
.comment-scroll {
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
}
.comment-footer {
  position: static;
  margin: 0;
  display: flex;
  align-items: flex-end;
  gap: 8px;
  padding: 10px 16px;
  border-top: 1px solid var(--color-border);
}
.comment-footer textarea {
  display: block;
  flex: 1;
  min-width: 0;
  font-size: max(16px, 1rem);
  resize: none;
  max-height: min(8rem, calc(var(--visible-height) * 0.4));
  overflow: auto;
}
```

위 padding 예시는 현재 `viewport-fit` 기본값을 전제로 한 키보드 위 배치다. 향후 `viewport-fit:cover`/standalone을 지원하면 닫힌 키보드의 홈 인디케이터 안전 여백과 열린 키보드의 여백을 구분해야 한다. **safe-area를 키보드 높이처럼 더하지 않는다.** 그 상태 판정이 완벽하지 않더라도 패널의 열림/닫힘이나 위치 결정에는 영향을 주지 않도록 분리한다.

```ts
// 위치/크기 바인더만의 스케치.
// 로그인/제출/scroll lock/focus scope/패널 수명주기는 이 함수의 책임이 아니다.
// 패널이 DOM에 들어간 뒤 layout effect에서 연결하고 닫을 때 cleanup한다.
function bindVisibleFrame(frame: HTMLElement) {
  const vv = window.visualViewport;
  let raf = 0;

  const update = () => {
    raf = 0;
    // absolute + initial containing block: 문서 좌표를 사용한다.
    const left = vv?.pageLeft ?? window.scrollX;
    const top = vv?.pageTop ?? window.scrollY;
    const width = vv?.width ?? document.documentElement.clientWidth;
    const height = vv?.height ?? window.innerHeight;

    Object.assign(frame.style, {
      left: `${left}px`,
      top: `${top}px`,
      width: `${width}px`,
      height: `${height}px`
    });
    frame.style.setProperty('--visible-height', `${height}px`);
  };

  const schedule = () => {
    if (!raf) raf = requestAnimationFrame(update);
  };

  update(); // 키보드가 이미 열린 채로 진입해도 초기 배치를 수행
  vv?.addEventListener('resize', schedule);
  vv?.addEventListener('scroll', schedule);
  window.addEventListener('resize', schedule);
  window.addEventListener('scroll', schedule, {passive: true});
  window.addEventListener('pageshow', schedule);

  return () => {
    cancelAnimationFrame(raf);
    vv?.removeEventListener('resize', schedule);
    vv?.removeEventListener('scroll', schedule);
    window.removeEventListener('resize', schedule);
    window.removeEventListener('scroll', schedule);
    window.removeEventListener('pageshow', schedule);
  };
}
```

여기서 `pageTop`/`pageLeft`는 문서 기준, `offsetTop`/`offsetLeft`는 layout viewport 기준이다. 이 구분과 이벤트 구독은 [MDN VisualViewport](https://developer.mozilla.org/en-US/docs/Web/API/VisualViewport)의 정의에 따른다.

포커스는 사용자 제스처 안에서 패널이 준비된 뒤 수행해야 한다. iOS에서 timeout/네트워크 응답 뒤의 비동기 `focus()`는 키보드를 열지 못할 수 있으므로, 작성 진입 시 `flushSync`로 패널 마운트를 완료한 후 `textarea.focus({preventScroll:true})`하는 방식 또는 라이브러리의 대응 패턴을 검토한다. **`preventScroll:true` 하나가 Safari의 모든 키보드 이동을 억제한다는 보장은 없다.** DOM 유지·overlay 관리·viewport 위치 추적을 함께 적용한다.

이 설계가 제거하는 것은 B/150 판정, 키보드 도중 static↔fixed 전환, placeholder 높이 보정, textarea blur 즉시 복귀, root smooth scroll과의 경쟁이다. 남는 브라우저 API 지연은 아래 한계와 실기기 검증으로 다룬다.

### 4.4 대안과 보장 한계

| 대안 | 사용할 상황 | 한계 |
| --- | --- | --- |
| 일반 흐름 textarea + 최소 16px + 포커스 스크롤 JS 제거 | 기존 상세페이지 UX를 유지하면서 복잡성을 줄이는 우선 비교안 | caret 노출은 브라우저에 맡기지만 키보드 바로 위 도킹은 보장하지 않는다. |
| resizes-content + 단일 높이 제한 앱 영역 + 내부 스크롤 + 일반 footer | 지원 버전으로 범위를 제한하고 실제 layout resize를 검증할 수 있을 때 | meta만 추가해서 현재 inline form을 도킹할 수는 없다. 미지원 iOS에는 viewport adapter가 필요하다. |
| 현재 fixed 보정 로직만 수선 | 레이아웃 변경이 어려운 경우의 임시안 | focus 세션·초기 측정·resize/scroll·scale·blur·placeholder를 모두 고쳐야 하며, Safari의 fixed 렌더링 특성과 포커스 중 배치 변경은 남는다. 최종 권장안은 아니다. |

**브라우저 웹만으로 모든 iOS 버전의 키보드 애니메이션 매 프레임에 정확히 붙는다고 보장할 수는 없다.** visual viewport 값 자체가 늦게 전달되는 구현에서는 rAF를 반복해도 아직 공개되지 않은 키보드 경계를 알아낼 수 없다. 또한 iPad floating/split keyboard는 직사각 visual viewport 축소만으로 키보드 위치를 표현하지 않을 수 있다. 목표 지원 범위는 우선 **iPhone Safari의 화면 하단 도킹 키보드, 안정화 이후 정확한 부착**으로 정의하고, 애니메이션 중 동작은 별도로 확인해야 한다. [viewport 갱신 지연 보고](https://bugs.webkit.org/show_bug.cgi?id=265578).

네이티브 앱과 동일한 키보드 애니메이션 동기화까지 필수라면, 네이티브 키보드 레이아웃/이벤트를 사용하는 별도 구현 범위다. 이 보고서의 웹 패턴은 현재 구조보다 원인 변수를 크게 줄이는 권장 설계이며, 미검증 코드를 “모든 Safari에서 검증된 완제품”으로 제시하는 것이 아니다.

## 5. 검증 방법과 원인 확정 기준

### 5.1 먼저 현재 로그인된 실기기에서 계측

Mac Safari Web Inspector로 문제 iPhone의 **로그인된 상세 탭**에 연결한다. 아래 스니펫은 제안하는 수동 진단 도구이며 이번 검토에서 사용자 탭에 실행하지 않았다. textarea 내용이나 인증 데이터는 수집하지 않고, 메모리에만 기록한다.

```js
(() => {
  const vv = window.visualViewport;
  const samples = [];
  let raf = 0;
  const bindings = [];

  function sample(event) {
    const form = document.querySelector('.cm-composer');
    const ta = document.querySelector('.cm-input');
    const rect = form?.getBoundingClientRect();
    const inputRect = ta?.getBoundingClientRect();
    const style = form && getComputedStyle(form);
    const bottom = vv ? vv.offsetTop + vv.height : window.innerHeight;
    samples.push({
      t: Math.round(performance.now()), event,
      scrollingElement: document.scrollingElement?.tagName,
      scrollY: window.scrollY,
      rootScrollTop: document.documentElement.scrollTop,
      bodyScrollTop: document.body.scrollTop,
      rootHeight: document.documentElement.clientHeight,
      innerHeight: window.innerHeight,
      vvHeight: vv?.height, vvWidth: vv?.width,
      vvTop: vv?.offsetTop, vvPageTop: vv?.pageTop, scale: vv?.scale,
      candidateBottom: window.innerHeight - bottom,
      activeTag: document.activeElement?.tagName,
      activeClass: document.activeElement?.className,
      fontSize: ta && getComputedStyle(ta).fontSize,
      position: style?.position, cssBottom: style?.bottom,
      paddingBottom: style?.paddingBottom,
      pinned: form?.classList.contains('cm-composer--pinned'),
      formTop: rect?.top, formBottom: rect?.bottom,
      formHeight: rect?.height,
      textareaTop: inputRect?.top, textareaBottom: inputRect?.bottom,
      gap: rect ? bottom - rect.bottom : null
    });
    if (samples.length > 3000) samples.shift();
  }

  function listen(target, event, name) {
    if (!target) return;
    const fn = () => {
      sample(name);
      if (!raf) raf = requestAnimationFrame(() => {
        raf = 0;
        sample('after-animation-frame');
      });
    };
    target.addEventListener(event, fn, true);
    bindings.push(() => target.removeEventListener(event, fn, true));
  }
  listen(vv, 'resize', 'vv.resize');
  listen(vv, 'scroll', 'vv.scroll');
  listen(window, 'resize', 'window.resize');
  listen(window, 'scroll', 'window.scroll');
  listen(window, 'pageshow', 'pageshow');
  listen(document, 'focusin', 'focusin');
  listen(document, 'focusout', 'focusout');
  listen(document, 'submit', 'submit');
  sample('initial');

  window.keyboardReview = {
    samples,
    stop() {
      bindings.forEach(remove => remove());
      cancelAnimationFrame(raf);
      return samples;
    }
  };
})();
// 재현 후: console.table(window.keyboardReview.stop())
```

로그만으로 실제 키보드 상단을 증명할 수는 없다. 화면 녹화 시점과 대응시켜 OS가 공개하는 visual viewport 경계와 실제 보이는 경계도 비교한다.

| 로그 결과 | 확정할 수 있는 범위 |
| --- | --- |
| `vv.scroll`에서 O가 바뀌고 `cssBottom`이 오래된 값으로 남으며 gap 부호가 바뀜 | 현 코드의 위치 갱신 누락을 실기기에서 확인한 것이다. |
| 키보드가 보이는데 `candidateBottom < 150`으로 pinned가 false | 키보드 판정과 위치 오프셋을 겸용한 결함을 실기기에서 확인한 것이다. |
| `cssBottom`은 최신인데 안정 상태의 `formBottom`이 `innerHeight - parseFloat(cssBottom)`과 불일치 | fixed containing block과 innerHeight의 전제 불일치, 조상의 computed style, WebKit의 렌더링/좌표 불일치를 추가 조사한다. 이 결과만으로 특정 WebKit bug ID까지 단정하지 않는다. |
| focus 전후 scale이 증가 | 해당 환경에서 확대가 발생했음을 확인할 수 있다. 글자 크기만 16px 이상으로 바꾼 A/B로 인과를 좁힌다. |
| blur → unpin → submit 누락 또는 폼 이동 | 제출 시 포커스 전환과 배치 변경의 부작용을 확인한다. 버튼 비활성화나 기본 validation 등 다른 submit 누락 원인도 구분한다. |
| form의 gap은 거의 0인데 textarea만 멂 | CSS의 제출 행·padding에 따른 정상적인 내부 간격인지 확인한다. 좌표 오류와 구분한다. |

### 5.2 권장 설계의 실기기 합격 조건

- 마지막으로 보고된 viewport 갱신부터 2 animation frames 이내를 목표로, scale=1에서 `abs((vv.offsetTop + vv.height) - footerRect.bottom) <= 2 CSS px`. 키보드가 열리는 애니메이션 중 API 보고가 지연된 시간은 따로 기록하고, 안정화 이후 합격 결과로 이를 가리지 않는다.
- textarea와 제출 버튼이 모두 보이고 caret과 터치 위치가 일치한다. 폼 하단 gap과 textarea 하단 gap을 따로 측정한다.
- 댓글 목록을 위아래 끝까지 움직여도 문서 스크롤이 연쇄되지 않으며, textarea의 긴 글 스크롤·선택·핀치 확대는 사용할 수 있다.
- 등록, 등록 오류, 연속 등록, 한글·일본어 IME 조합 중에도 폼의 DOM/key가 유지되고 포커스나 조합 중인 문자를 잃지 않는다.
- 키보드의 Done, 제출 버튼, 닫기 버튼에서 상태가 깨지지 않는다. 패널 종료 시 원래 상세페이지 스크롤과 적절한 포커스가 복원된다.
- 다시 열기·재포커스 후에도 핸들러가 중복되지 않고 오래된 bottom/높이/스크롤 잠금이 남지 않는다.

### 5.3 시험 조합과 원인 분리 순서

| 구분 | 경우 |
| --- | --- |
| OS·실행 환경 | 문제가 나는 실기기의 정확한 iOS/Safari 버전을 최우선으로 확인. 지원 대상 구버전과 신버전. 일반 Safari를 기준으로 하며 PWA/WKWebView를 지원한다면 별도 검증. |
| 진입 | URL 직접 열기, 목록에서 이동, 뒤로 가기/BFCache, 새로고침, 기존 탭, 다른 앱에서 복귀. 로드한 JS chunk도 기록. |
| 초기 위치 | 위/중간/아래, 짧은 작품과 긴 작품, 댓글 0개/다수, 주소창 펼침/접힘, Safari 상단/하단 도구막대 설정. |
| 키보드 | 한글/영문, 예측 후보, emoji, 반복 열기/닫기, 포커스를 유지한 채 키보드 닫기, 하드웨어 키보드. iPad floating/split은 별도 기능 한계 확인. |
| 표시 | 세로/가로, 회전 전후, 사용자 글자 크기 설정, 페이지 확대, 핀치 확대. |
| 조작 | 입력→등록, 실패 시 오류 표시, 긴 글/여러 줄, 선택·붙여넣기, 목록 끝 overscroll, 닫기→재개. |

원인 분리는 **현재 로그 → 글자 크기만 16px 이상 → 임시 root `overflow-x:clip` 유무 → 일반 흐름 기준안 → 독립 패널안** 순서로 한 번에 한 요인씩 비교한다. 이는 향후 검증 계획이며 이번에 코드나 스타일을 변경했다는 뜻이 아니다. `interactive-widget` A/B에는 OS 지원 여부와 실측한 layout/visual viewport 변화를 함께 기록한다.

데스크톱의 모바일 표시, User-Agent 변경, Playwright의 iPhone 설정만으로 iOS의 실제 키보드·도구막대·native focus pan을 재현할 수는 없다. 로직 반례나 DOM 배치 검사에는 사용할 수 있지만 이 문제의 최종 합격 판정은 실기기에서 해야 한다.

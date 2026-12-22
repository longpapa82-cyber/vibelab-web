# iOS Safari 댓글 고정 바 비침 진단

작성: 2026-12-22. 대상 소스: `43fad45cec46bbde8c8f546effc318d9343f6dcc`의 현재 작업 트리.

**결론:** 배경색이나 아래쪽 덮개만 늘려서는 해결을 보장할 수 없다. 현재 구현은 키보드로 달라진 visual viewport를 JS로 추적하면서, 별도로 움직이는 루트 스크롤과 fixed 배치를 함께 사용한다. 이 상호작용이 가장 유력한 원인이다. 다만 실제 비침 프레임을 측정하지 않았으므로 특정 WebKit 버그나 이벤트 지연을 이 사이트의 확정 원인으로 단정하지 않는다.

먼저 **`/post`에 한정한 `html`의 `overscroll-behavior-y: none`**을 현행 padding 방식에 추가하는 비교 실험이 적절하다. 일반적인 세로 rubber-band를 차단하는 표준 해법이며, 현재 피드의 무한스크롤 원리를 깨지 않는다. 키보드 viewport panning까지 남으면 **입력 중 문서 스크롤 잠금 + 독립 스크롤 패널 + 흐름 배치된 폼 + iOS touch/focus 처리**가 더 견고한 구조다. 두 방식 모두 이 앱의 실제 iPhone 통과 여부는 아직 미검증이다.

판정 표기:

- **[소스 확정]** 저장소 코드에서 직접 확인한 사실.
- **[외부 근거]** 표준 초안, 공식 문서, 공개 구현 또는 버그 보고로 확인한 사실. 버그 보고의 존재가 모든 iOS 버전에서의 재현을 뜻하지는 않는다.
- **[추정]** 현 증상에 대한 설명 후보. 실기기 계측으로 구분해야 한다.
- **[제안·미검증]** 이 저장소에는 적용하지 않은 설계·코드 스케치.

이번 작업은 소스·수정 이력·공개 자료를 읽는 진단이다. 라이브 반영 및 두 방식의 실패는 요청서의 관찰을 전제로 했다. 실제 iOS 기기 재현, 로그인, 댓글 작성, 런타임 CSS 주입, 빌드·테스트는 수행하지 않았다. 결과 파일 외 코드·설정 파일은 수정하지 않았다.

## ① 근본 메커니즘과 현재 구현

### 1.1 파일:라인으로 확인한 상태

| 항목 | 확인 내용 | 근거 |
| --- | --- | --- |
| 고정 트리거 | textarea 포커스가 기준이다. 키보드가 실제 열렸는지 별도로 확인하지 않는다. | [CommentComposer.tsx:76](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:76), [CommentComposer.tsx:133](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:133) |
| 보정식 | `max(0, innerHeight - (vv.offsetTop + vv.height))`를 React state에 저장한다. 순수한 키보드 높이가 아니라 두 viewport의 하단 차이다. | [CommentComposer.tsx:49](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:49), [CommentComposer.tsx:72](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:72) |
| 갱신 방식 | `vv.resize/scroll`, `window.resize/scroll`마다 rAF 한 번을 예약한다. 상시 rAF 루프가 아니다. | [CommentComposer.tsx:43](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:43), [CommentComposer.tsx:52](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:52) |
| 초기 보정 | 포커스 시 rAF, 150ms, 350ms에 추가 계산한다. | [CommentComposer.tsx:78](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:78) |
| 해제 | textarea blur 즉시 `pinned=false`. 키보드 닫힘 애니메이션 종료와 동기화하지 않는다. | [CommentComposer.tsx:87](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:87) |
| 현재 배치 | 클래스가 붙으면 `position:fixed; bottom:0`, 인라인 `paddingBottom:12+bottomOffset`. | [CommentComposer.tsx:124](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:124), [post.css:121](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/post.css:121) |
| 불투명 영역 | 폼의 배경은 `#ffffff`, `z-index:50`, margin 0. 폼 전체를 투명하게 만드는 선언은 없다. 그림자는 반투명이며 폼 바깥을 불투명하게 덮지는 않는다. | [post.css:126](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/post.css:126) |
| 문서 흐름 | 고정 전 폼의 자리를 보존하는 spacer가 없다. 폼은 댓글 목록보다 앞에 있다. | [CommentComposer.tsx:119](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:119), [CommentsSection.tsx:59](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentsSection.tsx:59) |
| 전역 overflow | `html`에 `overflow-x:clip`, body에는 overflow/overscroll 잠금이 없다. | [globals.css:9](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/globals.css:9), [globals.css:27](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/globals.css:27) |
| 별도 프로그램 스크롤 | 댓글 추가 시 `scrollIntoView`, 삭제 시 조건부 `window.scrollTo`가 있다. | [CommentsSection.tsx:26](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentsSection.tsx:26), [CommentsSection.tsx:48](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentsSection.tsx:48) |

**[소스 확정] 조상 clipping/transform의 흔한 원인은 현재 코드에서 발견되지 않았다.** DOM 경로는 `html > body > main.pd > section.pd-comments > div > form`이다. AuthProvider는 DOM wrapper를 만들지 않는다. `.pd-card {overflow:hidden}`은 작품 카드에만 적용되며 댓글 폼의 조상이 아니다. `.cm-list {overflow-x:clip}`도 폼의 형제 목록이다. NavBar의 `backdrop-filter` 역시 형제 요소에 있다. 따라서 이 선언들이 폼의 fixed containing block을 바꾼다고 설명하면 안 된다. 런타임에서 추가된 스타일 여부는 별도 확인 대상이다. 근거: [layout.tsx:31](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/layout.tsx:31), [providers.tsx:58](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/providers.tsx:58), [page.tsx:93](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/page.tsx:93), [page.tsx:132](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/page.tsx:132), [post.css:184](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/post.css:184), [nav.css:1](/Users/hoonjaepark/projects/vibelab-web/apps/web/components/nav.css:1).

### 1.2 “body가 늘어나서 fixed도 밀린다”로 단정하면 부정확하다

**[외부 근거] 다음 세 동작은 서로 다르다.**

1. 문서의 정상 스크롤: 문서 스크롤 범위 안에서 콘텐츠를 이동한다.
2. visual viewport panning: 키보드나 확대 때문에 작아진 가시 영역을 layout viewport 안에서 이동한다.
3. 경계 overscroll: 스크롤 끝을 넘어 당긴 뒤 돌아오는 rubber-band 시각 효과다.

키보드는 visual viewport를 줄이면서 layout viewport를 그대로 둘 수 있다. `position:fixed`가 곧 “물리 화면/키보드 위에 고정”이라는 뜻은 아니다. `offsetTop`은 layout viewport에 대한 visual viewport의 위치다. MDN도 VisualViewport 이벤트로 device-fixed를 흉내 내면 스크롤 중 flicker가 생길 수 있다고 명시한다. [MDN VisualViewport: Description 및 Simulating position: device-fixed](https://developer.mozilla.org/en-US/docs/Web/API/VisualViewport#simulating_position_device-fixed).

**[외부 근거] rubber-band는 body의 CSS 높이를 매번 늘리는 것으로 설명할 현상이 아니다.** CSS Overscroll 편집 초안 §4.2는 루트 overscroll 중 viewport 기준 fixed/sticky를 콘텐츠와 함께 overscroll시키지 않도록 하며, 그 시각 효과가 `getBoundingClientRect()`의 레이아웃 변화로 보고될 필요도 없다고 설명한다. 이는 의도된 동작이며 모든 Safari 버전의 구현 보증은 아니다. [CSS Overscroll 편집 초안 §4.2](https://drafts.csswg.org/css-overscroll-1/).

WebKit에도 fixed/rubber-band 위치 보정 회귀 이력이 있다. #206227의 패치는 `ScrollingTreeFixedNode::applyLayerPositions()`와 `layoutViewportRespectingRubberBanding()`을 통해 레이어 위치를 처리한다. 이는 단순 배경색 문제와 다른 엔진 경로가 있음을 보여준다. 다만 해당 수정은 일부 되돌려졌고, 오래된 macOS 재현을 이 iPhone 증상의 동일 버그로 확정할 수 없다. [WebKit #206227](https://bugs.webkit.org/show_bug.cgi?id=206227), [패치의 엔진 처리 설명](https://bugs.webkit.org/attachment.cgi?action=diff&id=388508).

키보드가 열린 상태에서는 `overflow:hidden`이어도 visual viewport가 이동하는 별도의 WebKit 문제가 보고되어 있다. 개발자 설명에는 확대 상태에서 갇히지 않도록 panning을 허용하는 배경도 나온다. 따라서 사용자가 “bounce”라고 부른 움직임 중 일부는 일반적인 경계 탄성이 아닐 수 있다. [WebKit #240860](https://bugs.webkit.org/show_bug.cgi?id=240860).

### 1.3 이 구현에서 가장 유력한 실패 경로

**[소스 확정 + 추정 구분]** 현재 갱신 경로는 다음과 같다.

```text
Safari 스크롤/키보드/viewport 변화
  → 전달된 scroll 또는 resize 이벤트
  → 예약된 requestAnimationFrame
  → React state 변경
  → form padding 변경, 레이아웃·페인트 반영
```

이벤트나 포커스 보정으로 예약한 작업이 없는 프레임에는 재계산하지 않는다는 것은 코드로 확정된다. 모든 compositor 프레임의 위치와 JS 계산·React 반영이 정확히 일치한다는 보장은 이 코드에 없다. 특히 `padding-bottom`은 상자의 높이를 바꾸므로, 이벤트를 더 구독하는 것만으로 모든 시각 프레임의 빈틈을 원천 제거했다고 볼 수 없다. [CommentComposer.tsx:43](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:43), [CommentComposer.tsx:127](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:127).

**[추정, 우선순위 높음]** root overscroll 또는 keyboard panning 중 실제 fixed 레이어 위치와 JS가 관찰한 viewport 하단이 잠시 다르면, 흰색 폼이 기대한 위치를 덮지 못할 수 있다. 이는 “불투명 흰색이 투명해진다”와 다르다. 공개 근거는 이러한 종류의 움직임/깜빡임 가능성을 지지하지만, 현재 비침이 위치 이탈인지 clipping/합성 실패인지는 영상과 계측이 필요하다.

**[외부 근거, 범위 제한]** Safari 17의 특정 하단 주소창 상태에서 키보드 애니메이션 종료까지 `visualViewport.height` 갱신이 늦는 보고가 있다. 이것은 JS가 항상 즉시 정확한 값을 받는다는 가정을 반박하지만, 키보드가 이미 열린 뒤 모든 bounce에서 이벤트가 지연된다는 증거는 아니다. [WebKit #265578](https://bugs.webkit.org/show_bug.cgi?id=265578).

**[소스 확정 / 기여 정도는 추정]** 폼이 fixed로 바뀌면 원래 흐름에서 빠지며 문서 높이와 스크롤 한계가 달라질 수 있다. spacer가 없으므로 짧은 댓글 페이지나 문서 끝에서 포커스할 때 위치 보정이 겹칠 가능성이 있다. blur 즉시 해제도 전송 버튼 탭·키보드 닫힘 때 별도 흔들림 후보다. 하지만 포커스를 유지한 반복 bounce까지 이것만으로 설명되지는 않는다. [CommentComposer.tsx:87](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:87), [CommentComposer.tsx:119](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:119).

### 1.4 두 배경 확장 방식이 모두 실패할 수 있는 이유

**[소스 확정]** 이력 `4e37fe8`은 `bottom:bottomOffset`과 `::after {top:100%; height:100vh; background:#fff}`를 사용했다. `43fad45`는 이를 삭제하고 현재 `bottom:0 + paddingBottom`으로 바꿨다. 요청서의 두 접근과 실제 diff가 일치한다.

| 방식 | 해결하는 것 | 해결하지 못하는 것 |
| --- | --- | --- |
| `bottom:offset + ::after` | 계산된 폼 아래쪽에 흰 영역을 추가한다. | 폼 자체의 위치·상단 경계, root bounce/panning, viewport 관측 지연, 합성/clipping 문제. 가상요소도 같은 폼에 종속된다. |
| `bottom:0 + padding-bottom` | 폼 자신의 상자 안에서 하단까지 불투명 배경을 이어 준다. | 실제 fixed 하단이 가시 하단과 어긋나는 경우, 잘못되거나 늦은 offset, root 움직임. padding이 바뀌면 폼 상단도 이동한다. |

**[코드에서 도출한 기하 조건]** fixed 상자 하단이 `innerHeight`와 같은 좌표계이고 offset이 최신이며 음수 clamp가 필요 없는 상태라면, 내용 하단은 대략 `innerHeight - (12 + offset) = vv.offsetTop + vv.height - 12`가 된다. 현재 방식은 이 조건에서는 타당하다. 실제 상자 하단·관측 시점이 달라지면 등식이 화면에서 성립하지 않을 수 있다.

따라서 “`::after`는 별도 레이어라 반드시 어긋난다”, “padding이면 언제나 비침이 없다”는 둘 다 증명되지 않은 일반화다. [post.css:116](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/post.css:116)의 예전 bottom 인라인 설명은 현 구현과 다르고, 120행의 비침 방지 설명도 실기기 보증으로 읽어서는 안 된다.

## ② `globals.css`의 `overflow-x: clip` 영향

**[소스 확정]** [globals.css:14](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/globals.css:14)는 일반 div가 아니라 `html`에 적용된다. 세로축은 지정하지 않았으므로 기본값 `visible`이다.

**[외부 근거] CSS Overflow §3.3의 루트 특례:**

- 루트의 overflow 값은 viewport에 적용된다.
- `html`의 양 축이 모두 `visible`일 때에만 body의 overflow를 viewport에 대신 전달하는 특례가 성립한다.
- viewport에 적용된 `clip`은 `hidden`, `visible`은 `auto`로 해석한다.

따라서 현재 값은 viewport에서 **가로 `hidden`, 세로 `auto`에 해당하는 처리**를 요구한다. body overflow 전파의 “양 축 visible” 조건도 성립하지 않는다. `getComputedStyle(html)`이 반드시 `hidden/auto` 문자열을 반환한다는 뜻은 아니다. computed value와 viewport 적용 규칙을 구분해야 한다. [CSS Overflow Level 3 §3.3](https://www.w3.org/TR/css-overflow-3/#overflow-propagation).

**판정:**

- **확정:** 이 선언은 가로 넘침 처리에 관여하며 **세로 bounce를 끄는 선언은 아니다**.
- **확정:** “clip은 스크롤 컨테이너를 만들지 않는다”는 일반 박스 설명만으로 루트 viewport 처리를 설명할 수 없다. [globals.css:11](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/globals.css:11)의 주석에는 이 예외가 빠져 있다.
- **추정:** Safari의 root clipping/합성 경로와 결합해 비침에 영향을 줄 가능성은 있으나, 현재 자료로 직접 원인이라고 확정할 수 없다. clip 유무만 바꾼 실기기 비교가 필요하다.
- **제안:** 전역 clip 제거 또는 hidden 치환을 첫 해결책으로 삼지 않는다. 제거하면 기존 가로 넘침 문제가 재발할 수 있고, hidden 치환이 세로 탄성을 끈다는 근거도 없다.

`overflow`의 body 전파와 `overscroll-behavior`의 적용 대상을 혼동하지 말아야 한다. 현재처럼 문서가 스크롤되는 구조에서는 루트 `html`에 overscroll 정책을 주는 것이 핵심이다. body에만 선언하거나 폼에만 선언해서 루트 제스처를 막는 것으로 간주하면 안 된다. 실제 scroll owner는 실기기에서 `document.scrollingElement`로 확인한다. [CSS Overscroll §2의 html 예제 및 §3](https://drafts.csswg.org/css-overscroll-1/#motivating-examples).

## ③ 해법, `/post` 한정 적용, 전역 부작용

### 3.1 현행 padding 방식을 유지하는 최소 변경 후보

**[외부 근거]** Safari/iOS 16부터 CSS Overscroll Behavior가 정식 지원된다. iOS 15 계열의 기본 활성 지원을 가정하면 안 된다. `CSS.supports()`는 문법 지원 확인이며 키보드·short-content 버그까지 통과했다는 검증은 아니다. [Safari 16.0 공식 발표](https://webkit.org/blog/13152/webkit-features-in-safari-16-0/), [지원표](https://caniuse.com/css-overscroll-behavior).

`contain`은 체이닝을 차단하지만 로컬 bounce를 허용한다. 이 증상의 실험에는 `none`이 맞다. 세로 문제라 **`overscroll-behavior-y:none`부터** 사용한다. shorthand `overscroll-behavior:none`은 가로축까지 바꾼다. [MDN overscroll-behavior 값 설명](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/overscroll-behavior#values).

**[제안·미검증] `post.css`에 둘 수 있는 코드 스케치 — globals.css 수정 불필요:**

```css
/* 실제 적용하지 않은 제안. main.pd가 있는 /post 문서에서만 활성화. */
@supports (overscroll-behavior-y: none) and selector(html:has(main.pd)) {
  html:has(main.pd) {
    overscroll-behavior-y: none;
  }
}
```

현재 route 표식은 [page.tsx:93](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/page.tsx:93)의 `main.pd`다. 이 안은 별도 세로 scroller가 아니므로 `.pd {overscroll-behavior-y:none}`만으로 바꾸는 것은 같은 효과가 아니다. 위 방식은 `/post` 문서의 루트 정책만 일시적으로 바꾸고, 해당 DOM이 사라지면 선택자가 불일치한다. CSS 파일 자체가 남아 있어도 피드에서는 적용되지 않는다. 비로그인·키보드가 닫힌 `/post`에서도 pull-to-refresh와 세로 bounce를 끈다는 비용은 있다.

입력 중으로 더 좁히려면 아래 선택자로 **대체**할 수 있다.

```css
html:has(main.pd .cm-composer:focus-within) {
  overscroll-behavior-y: none;
}
```

다만 `focus-within` 종료와 키보드 닫힘 완료는 다르다. 열림/닫힘 프레임과 첫 드래그까지 안정적으로 다루려면 `/post` 전체 활성화가 더 단순하다. 입력 세션만 적용해야 한다면 route 컴포넌트가 소유하는 root class를 사용하고, 세션 종료·unmount에서 반드시 복구한다. `.cm-composer--pinned`만 조건으로 쓰면 현재 rAF/React 갱신 뒤에 정책이 켜진다는 점도 고려한다. [CommentComposer.tsx:76](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentComposer.tsx:76).

**[제안·미검증] `:has()` 대신 route 생명주기를 사용하는 선택지:**

```tsx
// /post에서만 마운트되는 단일 Client Component 안의 스케치.
// useLayoutEffect를 import하고, 이 클래스의 소유자는 하나로 유지한다.
useLayoutEffect(() => {
  const root = document.documentElement;
  const name = 'vibelab-post-no-bounce';
  const alreadyPresent = root.classList.contains(name);
  root.classList.add(name);
  return () => {
    if (!alreadyPresent) root.classList.remove(name);
  };
}, []);
```

```css
html.vibelab-post-no-bounce { overscroll-behavior-y: none; }
```

여러 overlay가 같은 클래스를 공유한다면 이 단일 소유자 스케치 대신 참조 수를 관리해야 한다. 단순히 cleanup에서 `auto`를 덮어쓰면 원래 스타일/다른 소유자의 잠금을 훼손한다. 초기 hydration 전에도 확실히 적용하려면 DOM 기반 `:has()` 선택자가 더 적합하다.

**주의할 실제 전역 누출 경로:** `post.css`는 CSS Module이 아닌 일반 stylesheet이며 [page.tsx:13](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/page.tsx:13)에서 import한다. 여기에 무조건 `html {overscroll-behavior:none}`을 쓰면 파일 위치만으로 route scope가 생기지 않는다. Next 15 문서도 route 이동 시 stylesheet가 제거되지 않을 수 있음을 명시한다. 반드시 DOM 조건이나 복구되는 클래스로 제한해야 한다. [Next.js 15 Global CSS](https://nextjs.org/docs/15/app/getting-started/css#global-css).

“전역 변경 없음”이 **다른 route의 동작을 바꾸지 않음**이라면 위 방식이 충족한다. **html/body의 현재 문서 정책조차 건드리지 않음**이라는 의미라면 루트 bounce 자체를 CSS로 끌 수는 없으며, scroll owner를 `/post` 내부로 옮기는 구조 변경이 필요하다.

### 3.2 `none`의 효과를 어디까지 신뢰할 수 있는가

**일반 root rubber-band 차단은 표준 해법이다. 키보드 관련 모든 화면 이동을 해결하는 만능 CSS는 아니다.** 다음 보고는 구분해서 읽어야 한다.

| 공개 근거 | 확인되는 내용 | 이 사례에서의 의미 |
| --- | --- | --- |
| [WebKit #292603](https://bugs.webkit.org/show_bug.cgi?id=292603), 2025-05-06 보고 | 키보드/안전 영역 관련 하단 빈 스크롤 영역. 재현 CSS에 `html {overflow:hidden; overscroll-behavior:none}`이 포함된다. 조회 시 NEW. | `none + 100dvh + overflow:hidden`이면 모든 키보드 하단 문제가 해결된다는 주장에 반례. 동일한 비침 버그라고 확정하지는 않는다. |
| [WebKit #243452](https://bugs.webkit.org/show_bug.cgi?id=243452), 2022-08-02 보고 | 내용이 넘치지 않는 scroller에서 overscroll 정책이 기대대로 작동하지 않는 문제. | 짧은 댓글 목록·빈 패널·스크롤 범위가 없는 textarea도 검증해야 한다. 원 보고는 desktop Safari 테스트다. |
| [WebKit #332417](https://bugs.webkit.org/show_bug.cgi?id=332417), 2026-11-19 보고 | iOS 27 standalone에서 키보드가 열린 채 스크롤 불가 영역을 드래그하면 root panning. `contain`으로 막히지 않았다는 보고. | 최신 관련 보고도 존재한다. 여기서 `contain` 실패를 `none`의 동일 조건 실패로 바꿔 말해서는 안 된다. 일반 Safari 탭과도 구분해야 한다. |

body까지 같은 y 정책을 함께 주는 것은 body가 실제 scroller인 다른 레이아웃의 보완일 수 있다. **이 소스에서는 html이 우선이며, `html, body`를 모두 지정하는 것 자체가 위 WebKit 한계를 해결하지는 않는다.** y축만 적용했을 때와 양 축 shorthand의 결과가 다르면 그 버전의 구현 차이로 기록하고, 양 축 제한을 전역으로 확대하지 않는다.

### 3.3 가장 견고한 구조적 해법: 입력 세션을 독립 패널로 분리

**[외부 검증 사례]** Adobe React Spectrum은 iOS 입력 tray에서 VisualViewport로 가용 높이를 계산하고, 문서의 touch 스크롤을 차단하면서 tray 내부 스크롤을 허용하는 방식 및 전후 동영상을 공개했다. 현재 문제와 동일 앱은 아니지만, 단순 색 덮기보다 직접적으로 keyboard panning 경로를 제어하는 실제 사례다. [Adobe: Creating an accessible autocomplete experience — Mobile experience](https://react-aria.adobe.com/blog/building-a-combobox).

**[제안·미검증] 권장 구조:** 입력하는 동안 배경 문서는 잠그고, 댓글/설명은 패널 내부 scroller에서 움직이게 하며, 폼은 그 scroller 밖의 일반 흐름 행에 둔다. 폼 자체에는 fixed/sticky가 필요 없다. 패널의 가시 높이를 키보드에 맞추되, root의 반복 panning을 발생시키는 제스처 경로부터 차단한다.

```text
/post 입력 패널: 하나의 불투명한 표면
  ├─ 댓글/문맥 영역: min-height:0; overflow-y:auto
  └─ 입력 form: 일반 흐름, 별도의 비스크롤 행
배경 문서: 입력 세션 동안 잠금, 종료 시 원복
```

```css
/* 설계 스케치. DOM 분리와 viewport 갱신·scroll lock을 함께 구현해야 함. */
.post-input-panel {
  position: fixed;
  left: 0;
  right: 0;
  top: var(--post-vv-top);
  height: var(--post-vv-height);
  z-index: 60;
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
  overflow: hidden;
  background: #fff;
}
.post-input-panel__scroll {
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior-y: none;
}
.post-input-panel .cm-composer {
  position: static;
  margin: 0;
  padding: 14px var(--space-gutter) 12px;
  background: #fff;
}
```

위 스케치의 `--post-vv-top/height`는 `visualViewport.offsetTop/height`와 동기화한다. 패널이 이미 가시 높이만큼 줄었으므로 기존 `paddingBottom:12+bottomOffset`을 다시 적용하면 키보드 공간을 이중 차감한다. DOM을 포커스 순간에 재마운트하면 입력·IME가 끊길 수 있으므로 안정된 입력 노드를 유지하는 설계도 필요하다. 이 CSS만 붙이는 것은 완성된 scroll lock이 아니다.

**견고함에 필요한 동작:**

1. `/post` 입력 세션 시작 시 문서 스크롤 위치와 변경할 스타일을 보존하고 잠근다. `body {overflow:hidden}` 한 줄만으로 끝내지 않는다. `position:fixed; top:-savedScrollY` 방식도 keyboard panning까지 자동 해결한다고 가정하지 않는다.
2. 내부 목록과 textarea의 실제 스크롤은 허용한다. 빈 공간·폼 주변·스크롤 범위 없는 요소 및 경계에서 문서로 빠지는 터치를 처리한다. 필요 시 취소 가능한 `touchmove`에 `{passive:false}`로 `preventDefault()`를 적용한다.
3. 제스처가 시작되기 전에 overscroll 정책을 준비한다. pinch zoom, 텍스트 선택 핸들, textarea 내부 스크롤, 한글 IME, 버튼 탭을 무조건 차단하지 않는다.
4. 닫기·route 이동·unmount 때 리스너와 스타일을 복구하고 문서 위치를 복원한다. 댓글 등록 시 기존 `scrollIntoView`가 잠긴 root까지 움직이지 않도록 내부 scroller 대상 처리 또는 닫힘 후 실행을 설계한다. 근거: [CommentsSection.tsx:30](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/CommentsSection.tsx:30).

외부 구현 근거는 Adobe의 [usePreventScroll.ts, 고정 revision](https://github.com/adobe/react-spectrum/blob/43db8ce48938c8a15c744a0c61c35645c871f696/packages/react-aria/src/overlays/usePreventScroll.ts)이다. 94–117행은 iOS의 overflow 잠금 한계, 121–189행은 선택/확대 예외와 non-overflow 터치 처리, 193–204행은 등록·복구를 보여준다. 152행은 iOS 26에서 touchstart 이전 정책 적용 필요성을 설명한다. 이 구현도 선택/확대 상황을 best effort로 명시한다.

**도입 시 범위 주의:** 위 hook의 해당 revision은 열려 있는 동안 `* {overscroll-behavior:contain}` 스타일을 주입하고 focus 동작도 보정한다. 이미 설치된 의존성이 아니며, subtree 전용 CSS처럼 무심코 복사할 수 없다. 이 프로젝트에 채택한다면 `/post` 패널의 수명에 한정하고 해당 패키지 버전·내부 scroller 정책과 함께 검증해야 한다. 자체 구현 시에도 전체 문서에 영구적인 touch 차단을 두지 않는다. [동일 구현 158–164행 및 228–260행](https://github.com/adobe/react-spectrum/blob/43db8ce48938c8a15c744a0c61c35645c871f696/packages/react-aria/src/overlays/usePreventScroll.ts#L158).

**수용 비용:** 입력 중 배경 페이지를 직접 스크롤하는 UX가 바뀐다. 댓글을 계속 읽게 하려면 패널 내부에 문맥/목록을 제공해야 한다. 이 비용을 원하지 않으면 3.1의 scoped CSS부터 검증한다. “가장 견고”는 원인 경로를 줄이는 설계 판단이며, 모든 iOS 버전에 대한 무조건적 보증이 아니다.

### 3.4 대안과 비권장 단독 처방

| 접근 | 판단 |
| --- | --- |
| `sticky; bottom:0`만 치환 | 가장 가까운 scrollport와 containing block에 종속된다. 현재 폼은 목록 앞에 있으므로 원하는 하단 배치가 자동으로 성립하지도 않는다. 키보드의 visual viewport 추적 문제도 남는다. [MDN position](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/position#values) |
| 입력 중에도 문서 흐름 배치 유지 | viewport 고정 요구를 완화할 수 있다면 복잡성이 가장 낮다. 현재 기본 `.cm-composer` 배치가 기반이다. 키보드 위에 항상 보이는 UX는 포기한다. [post.css:113](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/post/[id]/post.css:113) |
| `z-index:999999`, `translateZ(0)`, `will-change` | 실제 stacking/페인트 문제를 계측했다면 진단 후보. root bounce나 viewport 불일치를 차단하는 검증된 일반 해법은 아니다. 현재 흰 폼은 이미 z-index 50이다. |
| `100vh`를 `100dvh`로 변경 | 브라우저 UI 높이와 소프트 키보드 가시 영역을 같다고 볼 수 없다. #292603에도 viewport 단위로 해결되지 않은 재현이 있다. |
| rAF 상시 루프, React 대신 직접 style 쓰기 | 반영 지연을 줄일 가능성은 있으나 브라우저가 제공하지 않는 정확한 viewport 값을 복구하지는 못한다. 먼저 원인을 구분해야 한다. |
| 전역 `touch-action:none` / 모든 touchmove 취소 | 피드·댓글·선택·확대 등 기본 조작을 훼손한다. 패널 내부 예외를 포함한 세션 단위 제어와 다르다. |
| `overflow:hidden`을 전역 적용 | 정상 문서 스크롤 자체를 막는 별도 변경이다. `overscroll-behavior:none`과 혼동하면 무한스크롤 장애를 잘못 진단하게 된다. |

### 3.5 전역 `overscroll-behavior:none`의 부작용 — 피드를 포함한 판단

**[소스 확정] 피드는 bounce에 의존하지 않는다.** [Feed.tsx:45](/Users/hoonjaepark/projects/vibelab-web/apps/web/components/Feed.tsx:45)는 `IntersectionObserver`로 sentinel을 관찰하며, `root`를 지정하지 않고 `rootMargin:'400px'`를 사용한다. 교차하면 `loadMorePosts(cursor)`를 호출하고 결과를 추가한다. 이 경로에는 touchmove나 overscroll 거리 검사가 없다. [Feed.tsx:27](/Users/hoonjaepark/projects/vibelab-web/apps/web/components/Feed.tsx:27), [Feed.tsx:64](/Users/hoonjaepark/projects/vibelab-web/apps/web/components/Feed.tsx:64), [actions.ts:11](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/actions.ts:11).

**[근거 기반 판단]** root를 생략한 IO는 viewport를 기준으로 하며 양수 rootMargin은 관찰 영역을 확장한다. overscroll 정책만 바꾸면 정상 스크롤·sentinel 배치·페이지 요청은 그대로이므로, **전역 none 때문에 현재 무한스크롤이 본질적으로 중단된다는 근거는 없다.** 실제 Safari 회귀 시험과는 별개인 정적 판단이다. [MDN Intersection Observer 옵션](https://developer.mozilla.org/en-US/docs/Web/API/Intersection_Observer_API#intersection_observer_options).

| 영향 | 전역 html/body에 none만 적용 | `/post` 조건으로 적용 | 수용 판단 |
| --- | --- | --- | --- |
| 정상 문서 스크롤·피드 추가 로딩 | 원리상 유지. IO를 끄거나 scrollHeight를 바꾸는 선언이 아니다. | 피드에 적용되지 않음. | 무한스크롤 손상 자체를 전역 변경 반대의 확정 근거로 쓰지 말 것. |
| native pull-to-refresh | 해당 경계 동작을 구현·준수하는 브라우저에서 차단. | `/post` 또는 입력 세션에만 제한. | 피드 새로고침 습관을 바꾸므로 전역 적용은 불필요한 비용. |
| 세로 끝의 탄성 피드백 | 사이트 전반에서 사라짐. | 상세 페이지에만 사라짐. | 입력 안정성을 위해 상세에서 수용 가능하다는 설계 판단. |
| 가로 bounce/overscroll navigation | shorthand none이면 x축도 정책 변경. 브라우저·OS 고유 edge-back이 모두 차단된다고 보장할 수는 없음. | 상세에서만 영향. y longhand면 x 정책 유지. | 이번 문제에는 y축 우선. |
| 중첩 scroller | 상속되는 속성이 아니므로 html/body 선언이 모든 textarea·패널의 로컬 bounce를 자동 차단하지 않음. | 필요한 내부 scroller에만 별도 지정. | 전역 `*` 규칙으로 확대하지 말 것. |
| 프로그램 스크롤 | `scrollIntoView`, `scrollTo`, 포커스 이동을 일괄 금지하지 않음. | 기존 댓글 등록 동작은 계속 별도 고려 필요. | scroll lock과 구분. |
| 다른 페이지의 sticky·레이아웃 | 이 속성만으로 새 scroll container를 만드는 것은 아님. | route 밖 변화 없음. | overflow/height/position 변경을 섞었는지 구분. |

경계 동작·축별 정책·비상속 성질의 근거: [CSS Overscroll §4](https://drafts.csswg.org/css-overscroll-1/#overscroll-behavior-properties), [MDN overscroll-behavior](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/overscroll-behavior).

**실제 피드를 망가뜨릴 수 있는 동반 변경:** `overflow:hidden`, `height:100%`, body fixed 또는 취소 리스너가 `/post` 이탈 뒤 남는 경우다. 피드를 별도 scroller로 옮기면 IO가 내부 clipping과 rootMargin의 영향을 다르게 받으므로 그때는 관찰 root도 재검토해야 한다. 이는 `none` 단독의 부작용과 구분한다.

현재 홈의 무한스크롤은 “전체” 탭의 `<Feed>`다. “팔로잉” 탭은 최신 N개를 표시하는 별도 목록이므로, 팔로잉에서 다음 페이지 요청이 없다는 사실을 회귀로 판단하면 안 된다. [app/page.tsx:79](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/page.tsx:79), [app/page.tsx:98](/Users/hoonjaepark/projects/vibelab-web/apps/web/app/page.tsx:98).

## ④ 검증 방법과 채택 기준

아래는 **향후 실기기 검증 절차**이며 이번 진단에서 수행한 테스트 결과가 아니다. 코드 스케치는 문서 안에만 작성했다.

### 4.1 먼저 root bounce와 keyboard panning을 구별한다

문제가 나는 iPhone/iOS 빌드, Safari 탭/홈 화면 실행 여부, 주소창 위치·접힘 상태, 세로/가로 방향, 텍스트 크기, `visualViewport.scale`을 기록한다. 로그인된 `/post/{id}`에서 포커스를 유지하고, 문서 위·중간·아래와 textarea 내부/폼 빈 공간에서 각각 드래그한다.

동시에 읽을 값:

```js
// Web Inspector에서 사용하는 읽기 전용 단발 계측 스케치.
(() => {
  const root = document.documentElement;
  const scroller = document.scrollingElement;
  const vv = window.visualViewport;
  const form = document.querySelector('.cm-composer');
  const input = form?.querySelector('textarea');
  const rect = form?.getBoundingClientRect();
  const css = form ? getComputedStyle(form) : null;
  return {
    active: document.activeElement?.tagName,
    classes: form?.className,
    compatMode: document.compatMode,
    scrollingElement: scroller?.tagName,
    scrollY: window.scrollY,
    rootScrollTop: scroller?.scrollTop,
    rootScrollHeight: scroller?.scrollHeight,
    rootClientHeight: scroller?.clientHeight,
    innerHeight: window.innerHeight,
    visual: vv && {
      top: vv.offsetTop, pageTop: vv.pageTop,
      height: vv.height, scale: vv.scale
    },
    form: rect && {top: rect.top, bottom: rect.bottom, height: rect.height},
    paddingBottom: css?.paddingBottom,
    background: css?.backgroundColor,
    rootOverflowX: getComputedStyle(root).overflowX,
    rootOverflowY: getComputedStyle(root).overflowY,
    rootOverscrollY: getComputedStyle(root).overscrollBehaviorY,
    inputScroll: input && {
      top: input.scrollTop,
      height: input.scrollHeight,
      clientHeight: input.clientHeight
    }
  };
})();
```

단발 값만으로 순간 비침을 증명할 수는 없다. 실제 비교에서는 같은 항목을 이벤트와 rAF 시점에 짧게 메모리 버퍼로 수집하고 화면 녹화와 맞춘다. 매 프레임 console 출력은 측정 자체의 부하가 될 수 있다. 계측 종료 시 리스너/rAF를 제거한다.

| 관찰 | 해석 |
| --- | --- |
| 실제 root 경계에서 당길 때만 재현하고 y-none으로 움직임·비침이 함께 사라짐 | 일반 root overscroll이 주된 트리거였다는 강한 근거. |
| y-none 상태인데 문서 중간에서도 `vv.offsetTop/pageTop`이 변하며 폼이 밀림 | keyboard visual viewport panning 또는 브라우저 UI 이동을 우선 조사. |
| `scrollHeight`가 focus 직후 급감 | fixed 전환의 흐름 제거 효과. 계속되는 bounce와는 별도로 비교. |
| 비침 때 pinned 클래스가 사라짐 | blur/포커스 전환 경로부터 조사. compositor 버그로 바로 결론내리지 않음. |
| 폼 rect는 일정한데 그 내부의 흰색이 영상에서 빠짐 | clipping/합성 문제 후보. rect는 compositor 시각 효과를 모두 반영하지 않으므로 이것만으로 확정하지 않음. |
| 보이는 것이 폼 border-box 바깥 그림자 영역뿐임 | 불투명 폼 내부 누출과 구분. 그림자는 원래 뒤 콘텐츠를 완전히 가리지 않음. |

### 4.2 한 번에 하나씩 비교할 실험

| 순서 | 실험군 | 확인 목적 |
| --- | --- | --- |
| A | 현재 코드 그대로 | 동일 기기·동일 동작의 기준 영상. |
| B | A + `/post`의 html에 y-none만 | padding 구현을 유지한 채 일반 bounce 원인을 제거하는지 확인. |
| C | B에서 `overflow-x:clip`만 일시 해제 | root clip이 추가 기여하는지 분리. 가로 넘침도 함께 기록. |
| D | A에서 clip만 해제 | none과 clip의 효과가 섞여 원인 판정이 왜곡되는지 확인. |
| E | B가 실패할 경우 `/post` 내부에서만 양 축 none 비교 | y longhand와 shorthand의 해당 iOS 동작 차이 확인. 전역 배포 근거로 확대하지 않음. |
| F | 독립 패널 + 문서 잠금 + touch/focus 처리 | 일반 bounce 이외의 root panning이 남는 경우의 구조적 대안 검증. |

개발자 도구에서 값이 `none`으로 보이는 것과 실제 탄성이 차단되는 것은 별도 성공 조건이다. B 이후에도 root가 움직인다면 먼저 gesture 시작 위치·실제 scroller·keyboard panning 여부를 확인한다. 흰 덮개의 높이만 계속 키우는 재시도는 원인을 구분하지 못한다.

### 4.3 필수 회귀 범위

- 원래 문제가 나는 기기와 지원 대상 iOS 대표 버전에서 검사한다. desktop Safari나 Playwright WebKit의 모바일 크기 설정만으로 실제 iOS 키보드·UIScrollView bounce 검증을 대체하지 않는다.
- 짧은/긴 댓글 목록, textarea 1줄/여러 줄, textarea 자체 스크롤 끝, 폼 주변 여백, 빠른 fling, 위·아래 경계 당기기를 검사한다.
- 키보드 열기·닫기·다시 열기, 전송 버튼 탭, 한글 조합 중 입력, QuickType 상태 변화, 회전, 확대, 텍스트 선택을 검사한다.
- 댓글 등록의 자동 스크롤과 삭제 후 위치 보정이 잠금과 충돌하지 않는지 확인한다.
- `/` 전체 피드에서 실제로 다음 페이지를 3회 이상 받아 카드가 추가되는지 확인한다. `/post` 진입·입력·뒤로가기 후 같은 동작을 반복한다. cursor 종료와 네트워크 오류는 CSS 회귀와 분리한다.
- route 이탈 후 root의 overscroll/overflow/position, 주입 class·스타일, 취소 리스너가 원상복구되었는지 확인한다. 정상 문서 스크롤, 피드 native pull-to-refresh, 가로 뒤로가기 동작도 비교한다.

**채택 기준:** B가 실제 기기에서 반복 비침을 없애고 route 이탈 후 피드 동작을 유지하면 scoped y-none이 최소 변경 해법이다. B로 정상 bounce는 없어졌는데 keyboard panning/비침이 남으면, 같은 padding 보정의 반복 확장 대신 F의 독립 입력 패널로 전환한다. 어느 쪽도 이 진단만으로 “라이브 해결 완료”라고 판정하지 않는다.

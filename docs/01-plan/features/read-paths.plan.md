# Plan: read-paths (Phase 1)

> 로그인 없이 앱의 모든 공개 콘텐츠를 웹에서 열람 + SEO. anon 기반이라 Phase 2(인증) 불요.
> 상위: `../../../vibeLab/claudedocs/WEB-SERVICE-MASTER-PLAN.md` · Phase 0: `web-foundation`
> 작성일: 2026-12-22

## 1. 목표

"앱 설치 없이 웹에서 작품을 열람하고, 검색엔진이 색인한다." 서비스의 첫 실질 가치(유입→전환 퍼널 단축).

- 피드(홈)·탐색(랭킹/최신)·검색·작품 상세·메이커 프로필 — 전부 공개 읽기
- 기존 빌드타임 정적 `/post/{id}`·`/u/{id}` → **Next 동적 라우트(ISR)로 승격** (실시간성↑·유지보수↑)
- SEO 메타·OG·Twitter·JSON-LD·Smart App Banner **계승**

## 2. 범위

### In Scope
- [ ] `/` 홈 피드 — SSR 초기 + CSR 무한스크롤(listPage 커서)
- [ ] `/explore` — 랭킹(daily/weekly/all) + 최신
- [ ] `/search?q=` — 제목·설명·태그 검색(CSR)
- [ ] `/post/[id]` — 작품 상세(ISR): 작품 정보 + 댓글(읽기) + 메타/JSON-LD
- [ ] `/u/[id]` — 메이커 프로필(ISR): 작성자 정보 + 작품 그리드
- [ ] core 확장: `getById`, `rankings`, `listByAuthor`, `search`, 댓글 읽기, 프로필 읽기 (전부 anon·client 주입형)
- [ ] SEO 유틸 이식: `safeJson`·`safeUrl`·`clip` → core, `generateMetadata`로 OG/Twitter
- [ ] JSON-LD(CreativeWork/ProfilePage) + Smart App Banner
- [ ] 공통 UI: PostCard·그리드·앱 글래스/hairline 스타일(토큰 재사용)
- [ ] 기존 정적 `/post`·`/u` → 동적 라우트 자연 대체, sitemap 재생성 연계

### Out of Scope (후속)
- 좋아요/저장/댓글쓰기/팔로우 등 **상호작용**(인증 필요) → Phase 3
- 로그인 시 voted/saved 상태 표시 → Phase 3 (Phase 1은 비로그인 읽기만)
- 알림·설정·관리자 → Phase 4·5

## 3. 요구사항

### 기능 (FR)
| ID | 요구사항 | 우선 |
|----|----------|------|
| FR-01 | `/` 홈이 SSR로 피드 첫 페이지 렌더(커서 페이지네이션 이어받기) | P0 |
| FR-02 | `/post/[id]` ISR — 작품 상세 + 공개 댓글 목록 | P0 |
| FR-03 | `/u/[id]` ISR — 메이커 + 작품 그리드 | P0 |
| FR-04 | `/explore` 랭킹(daily/weekly/all) + 최신 | P1 |
| FR-05 | `/search?q=` 제목·설명·태그 검색 | P1 |
| FR-06 | 각 상세/프로필에 OG·Twitter·JSON-LD·Smart App Banner | P0 |
| FR-07 | 없는 작품/프로필 → 404(notFound) | P1 |

### 비기능 (NFR)
| ID | 요구사항 | 기준 |
|----|----------|------|
| NFR-01 | anon 조인 우회 유지(POST_SELECT) | 42501 회피 |
| NFR-02 | Date.now() 파생값(ago/score) 클라 전용 | hydration mismatch 방지 |
| NFR-03 | UGC XSS 방어(safeJson/safeUrl, Next 자동 이스케이프) | 보안 |
| NFR-04 | ISR revalidate 60s | 실시간성↔비용 균형 |
| NFR-05 | LCP<2.5s, CLS<0.1, 번들 예산 | 성능 룰 |
| NFR-06 | `tsc --noEmit` + `next build` 통과 | 품질 게이트 |

## 4. 제약 & 가정
- **Phase 0 인프라 재사용**: server/client/middleware·core·토큰 그대로.
- **인증 미도입**: Phase 1 읽기 함수는 viewerId 없이 호출(voted/saved 생략). core 함수는 Phase 3에서 viewerId 오버로드 추가 설계.
- **백엔드 불변**: 기존 anon RLS·SELECT 그대로. 신규 테이블 0.
- **이미지**: thumbnail_url 공개 URL 직접 사용(next/image 최적화 검토).

## 5. 성공 기준 (DoD)
- [ ] `/`, `/post/[id]`, `/u/[id]`, `/explore`, `/search` 라이브 렌더(실데이터)
- [ ] 상세/프로필 페이지 소스에 OG·JSON-LD·Smart App Banner 포함(view-source 확인)
- [ ] 없는 id → 404
- [ ] `tsc`+`build` 통과, 라이트하우스 LCP<2.5s
- [ ] 기존 정적 `/post`·`/u`와 URL 호환(링크 안 깨짐)

## 6. 리스크
| 리스크 | 완화 |
|--------|------|
| 🟡 hydration mismatch(ago/score) | 시각 파생은 클라 훅 전용(NFR-02) |
| 🟡 SEO 유틸 재작성 드리프트 | 기존 safeJson/safeUrl/clip 이식(재작성 금지) |
| 🟡 ISR 캐시 vs 신규작품 노출 | revalidate 60s + 필요 시 on-demand revalidate |
| 🟢 next/image 외부 도메인 | Supabase storage 도메인 remotePatterns 허용 |

## 7. 병렬화
독립 라우트 4갈래: 상세(`/post`) ∥ 프로필(`/u`) ∥ 피드(`/`) ∥ 탐색·검색(`/explore`,`/search`). 공통 core 읽기함수·PostCard·SEO유틸이 선행 기반.

## 8. 다음
`/pdca design read-paths` — 라우트별 렌더전략·core 함수 시그니처·SEO 이식 매핑·PostCard 설계.

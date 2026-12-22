# Plan: web-write (Phase 3)

> 웹에서 작품 등록·상호작용(좋아요·댓글·팔로우·저장·모더레이션) 완결. "완전 동등"의 핵심.
> 상위: `../../../vibeLab/claudedocs/WEB-SERVICE-MASTER-PLAN.md` · Phase 0~2 인프라·인증 재사용.
> 작성일: 2026-12-22

## 1. 목표
"웹에서 로그인한 사용자가 작품을 올리고, 좋아요·댓글·팔로우로 상호작용한다." 유입→전환 퍼널의 종착점(SEO 유입이 앱 설치 없이 바로 기여자가 됨).

- 작품 등록/수정/삭제 (이미지 업로드 포함)
- 좋아요·저장(북마크)·댓글쓰기·댓글좋아요·댓글삭제
- 팔로우/언팔로우
- 모더레이션: 신고(작품/댓글/유저)·차단/차단해제
- 로그인 시 상태 표시: voted/saved/following (Phase 1 읽기에 viewer 오버레이 추가)

## 2. 범위

### In Scope
- [ ] `/submit` 작품 등록/수정 — 폼 + 이미지 업로드(Canvas 리사이즈)
- [ ] 이미지 업로드: `<input type=file>` + Canvas 리사이즈 → blob → upload (magic-byte 등 검증 재사용)
- [ ] 좋아요/저장 토글 (상세·카드) — 낙관적 업데이트
- [ ] 댓글 쓰기/삭제/좋아요 (상세)
- [ ] 팔로우/언팔로우 (프로필)
- [ ] 모더레이션: 신고·차단 (상세·프로필·댓글 메뉴)
- [ ] core 확장: postService 쓰기(create/update/delete/toggleLike/toggleSave/addComment/deleteComment/toggleCommentLike), follow, moderation, upload(web)
- [ ] 로그인 시 viewer 상태: listPage/getById 에 votedSet/savedSet 오버레이(선택 viewerId)
- [ ] 쓰기 UI는 로그인 필수(미로그인 → /login 유도)

### Out of Scope
- 작품 등록 후 알림(푸시) → Phase 4
- 관리자 모더레이션 처리 → Phase 5
- 실시간 댓글(구독) → 후속

## 3. 요구사항

### 기능 (FR)
| ID | 요구사항 | 우선 |
|----|----------|------|
| FR-01 | `/submit` 작품 등록(제목·설명·링크·태그·이미지) | P0 |
| FR-02 | 이미지 업로드(Canvas 리사이즈 + magic-byte 검증 + Storage) | P0 |
| FR-03 | 작품 수정·삭제(소유자, 삭제 시 Storage 정리) | P1 |
| FR-04 | 좋아요·저장 토글(낙관적) | P0 |
| FR-05 | 댓글 쓰기·삭제·좋아요 | P0 |
| FR-06 | 팔로우·언팔로우 | P1 |
| FR-07 | 신고(작품/댓글/유저)·차단/해제 | P1 |
| FR-08 | 로그인 시 voted/saved/following 상태 표시 | P1 |

### 비기능 (NFR)
| ID | 요구사항 | 기준 |
|----|----------|------|
| NFR-01 | 업로드 다층검증(Content-Length·byteLength·magic-byte) 재사용 | 보안(polyglot 차단) |
| NFR-02 | 쓰기는 인증 서버액션 경유 + RLS 최종방어 | 보안 |
| NFR-03 | 낙관적 업데이트 후 복제지연 대비(refetchType:none) | 앱 교훈 계승 |
| NFR-04 | PostgREST 에러는 반드시 throw(롤백 보장) | 앱 #10 |
| NFR-05 | tsc+build + code-reviewer + security-reviewer | 품질 |

## 4. 제약 & 가정
- **Phase 2 인증 전제**: 쓰기는 세션 필수. 서버액션에서 getUser() 가드 + RLS.
- **upload 로직 재사용**: pick(네이티브)만 웹 Canvas 버전으로 교체. upload() magic-byte 등은 client 주입형 포팅.
- **백엔드 불변**: posts/comments/likes/saves/follows/reports/blocks RLS·Storage 정책 그대로. 신규 테이블 0.
- **Storage 경로**: `{uid}/{filename}` flat(앱 정책 계승).
- **낙관적 업데이트**: Phase 1 은 서버액션 기반이라 react-query 없음 → 쓰기는 낙관적 로컬 상태 + 서버액션 + 재검증 패턴. [[react-query-cross-screen-cache]]·[[rn-android-navbar-overlap-and-optimistic-insert]]

## 5. 성공 기준 (DoD)
- [ ] 로그인 후 `/submit` 으로 작품 등록(이미지 포함) → 피드/프로필 즉시 반영
- [ ] 좋아요·저장·댓글·팔로우 동작 + 상태 표시
- [ ] 신고·차단 동작
- [ ] 비로그인 쓰기 시도 → /login 유도
- [ ] 업로드 검증(비이미지·초과크기 거부)
- [ ] tsc+build + 두 리뷰 HIGH 0 + 라이브 스모크

## 6. 리스크
| 리스크 | 심각도 | 완화 |
|--------|--------|------|
| 업로드 polyglot 위장 | 🔴 | magic-byte sniff 재사용(NFR-01) |
| 낙관삽입 복제지연 덮어쓰기 | 🟡 | refetchType:none 패턴(앱 교훈) |
| PostgREST 에러 무시로 롤백 안 됨 | 🔴 | 반드시 throw(NFR-04) |
| 쓰기 권한 우회 | 🔴 | 서버액션 getUser + RLS 이중 |
| Canvas 리사이즈 브라우저 호환 | 🟡 | 표준 Canvas API, 큰 이미지 상한 |

## 7. 병렬화
core 쓰기 서비스 선행 → 작품등록(`/submit`) ∥ 상호작용(좋아요·댓글) ∥ 팔로우 ∥ 모더레이션. viewer 오버레이는 읽기 함수 확장.

## 8. 다음
`/pdca design web-write` — upload(web Canvas)·쓰기 서비스 포팅·낙관적 업데이트·viewer 오버레이·신고/차단 UI 설계.

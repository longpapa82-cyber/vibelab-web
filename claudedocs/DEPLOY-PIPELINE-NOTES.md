# vibeLab 웹 배포 파이프라인 메모

> 2026-12-24 배포 파이프라인 끊김 진단·복구 기록.

## 배포 구조 (확정)

- **호스팅**: Vercel (프로젝트 `vibelab-web`, team `090723's projects`)
- **도메인**: https://vibelab.link (Cloudflare DNS → Vercel)
- **Git 연동**: GitHub `longpapa82-cyber/vibelab-web`
- **Production Branch**: `main` (단, 과거 `feat/web-app-nextjs` push도 production 배포를 일으켜 왔음 — Vercel 설정상 feat도 프로덕션으로 승격돼 온 이력)
- **Root Directory**: `apps/web`
- **빌드**: `cd ../.. && pnpm --filter @vibelab/web build` (monorepo)
- **리전**: icn1 (서울)

## 2026-12-24 끊김 사건

**증상**: 어제·오늘 커밋(문구·색대비·트렌딩 스트립·배지)이 라이브(vibelab.link)에 반영 안 됨. 트래픽도 12/22부터 급락.

**진단**:
- Vercel 프로젝트가 **12/22 생성**됨(최근 이전/재생성).
- 그 이후 **GitHub 연동이 끊긴 상태** → git push가 자동 배포를 트리거 못 함.
- 과거 배포는 전부 ~2일 전(feat/web-app-nextjs, production, READY)에서 멈춤.

**복구**:
1. `vercel git connect` → GitHub 재연결 ("Connected").
2. `vercel --prod --yes` (repo 루트에서) → 수동 프로덕션 배포로 즉시 반영.
3. 재연결 후 push → 자동 배포 복구 확인.

## 교훈 / 체크리스트

- **"git push = 자동 배포"를 당연시 말 것.** 반드시 실제 배포가 생겼는지 확인:
  - `vercel ls vibelab-web --prod` (최근 배포 Age 확인)
  - 또는 라이브 사이트에서 변경 흔적 grep (예: 바뀐 문구)
- 자동 배포가 안 되면: `vercel git connect` (연동 끊김 복구) → 안 되면 `vercel --prod` (수동).
- **수동 배포는 repo 루트에서** 실행 (Root Directory가 `apps/web`이라 `apps/web`에서 하면 경로 중복 에러).

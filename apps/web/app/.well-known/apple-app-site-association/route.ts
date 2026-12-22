/**
 * Apple App Site Association (AASA) — 유니버설 링크 규칙을 iOS 에 알려주는 파일.
 *
 * 왜 라우트 핸들러인가:
 * - public/.well-known/ 정적 파일은 일부 배포(CF/Next adapter)에서 점(.)폴더가
 *   숨겨져 404 가 된다(실제 vibelab.link 가 404 였던 원인). 라우트로 서빙하면
 *   배포 환경과 무관하게 200 + 올바른 Content-Type(application/json)을 보장한다.
 *
 * 현재 정책: applinks details 를 '빈 배열'로 둔다 = 이 도메인의 어떤 경로도 앱으로
 * 열지 않음. 앱(associatedDomains: applinks:vibelab.link)이 /post·/u 를 가로채
 * 웹 로그인 직후 앱이 떴다가 홈으로 튕기던 문제를 차단한다. iOS 가 이 파일을
 * 재수신하면 "이 도메인은 앱 링크 없음"으로 갱신한다.
 *
 * 앱이 안정화되어 딥링크를 제대로 처리하게 되면, details 에 아래를 다시 넣는다:
 *   { appIDs: ['VC5L9S5QPX.com.hoonjaepark.vibelab'],
 *     components: [{ '/': '/post/*' }, { '/': '/u/*' }] }
 */
import { NextResponse } from 'next/server';

export const dynamic = 'force-static'; // 빌드 타임 고정 — 매 요청 함수 실행 불필요.

const AASA = {
  applinks: {
    // 빈 details = 앱으로 보낼 경로 없음(유니버설 링크 비활성).
    details: [],
  },
  // 비밀번호 자동완성 등 — 앱 링크와 무관하고 무해하므로 유지.
  webcredentials: {
    apps: ['VC5L9S5QPX.com.hoonjaepark.vibelab'],
  },
};

export function GET() {
  // Apple 요구: Content-Type 은 application/json, 확장자·리다이렉트 없이 200.
  return NextResponse.json(AASA, {
    headers: { 'content-type': 'application/json' },
  });
}

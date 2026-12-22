// Cloudflare Pages Functions 미들웨어.
// 목적: /.well-known/apple-app-site-association(AASA) 와 /.well-known/assetlinks.json 을
//       SPA 폴백(index.html)에 먹히지 않게 JSON으로 직접 응답한다.
// 배경: CF Pages는 점(.)으로 시작하는 디렉터리(.well-known)를 정적 업로드에서 제외하므로
//       public/.well-known/* 파일이 배포되지 않아 404→index.html 폴백이 발생한다.
//       미들웨어에서 코드로 직접 응답하면 업로드 제외/폴백과 무관하게 항상 올바른 JSON을 준다.

// iOS Universal Links (appID = TeamID.BundleID)
// 유니버설 링크 비활성화 — applinks.details=[] 로 어떤 경로도 앱으로 보내지 않는다.
// (현재 Vercel 라우트 app/.well-known/.../route.ts 와 동일 정책. 이 CF 파일은 배포
//  경로가 Cloudflare 로 바뀌었을 때 옛 /post·/u 규칙이 부활하지 않도록 통일해 둔 것.)
// 앱이 안정화되면 양쪽(여기 + Vercel 라우트)에 details 를 다시 채운다.
const AASA = {
  applinks: {
    details: [],
  },
  webcredentials: {
    apps: ['VC5L9S5QPX.com.hoonjaepark.vibelab'],
  },
};

// Android App Links.
// ⚠️ sha256_cert_fingerprints 는 Play App Signing(앱 서명 키)의 SHA-256 이어야 한다.
//    업로드 키가 아님 — Play Console → 앱 → 앱 무결성 → 앱 서명 에서 확인.
//    값 교체 전까지는 Android App Links 검증이 통과하지 않는다(iOS는 지금도 동작).
const ASSETLINKS = [
  {
    relation: ['delegate_permission/common.handle_all_urls'],
    target: {
      namespace: 'android_app',
      package_name: 'com.hoonjaepark.vibelab',
      sha256_cert_fingerprints: ['REPLACE_WITH_PLAY_APP_SIGNING_SHA256'],
    },
  },
];

const JSON_HEADERS = {
  'content-type': 'application/json',
  'cache-control': 'public, max-age=3600',
};

export async function onRequest(context) {
  const { request, next } = context;
  const { pathname } = new URL(request.url);

  if (pathname === '/.well-known/apple-app-site-association') {
    return new Response(JSON.stringify(AASA), { headers: JSON_HEADERS });
  }
  if (pathname === '/.well-known/assetlinks.json') {
    return new Response(JSON.stringify(ASSETLINKS), { headers: JSON_HEADERS });
  }

  // 그 외 모든 요청은 정적 자산/SPA 처리로 그대로 통과.
  return next();
}

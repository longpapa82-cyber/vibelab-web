#!/usr/bin/env node
/**
 * Apple Sign in with Apple — Client Secret(JWT) 생성기.
 * Supabase Apple provider 의 "Secret Key (for OAuth)" 칸에 넣을 ES256 JWT 를 만든다.
 *
 * 준비물(Apple Developer 에서):
 *   - Team ID (우상단, 예: VC5L9S5QPX)
 *   - Key ID (Keys 메뉴에서 생성한 Sign in with Apple 키의 ID)
 *   - Service ID (Identifiers 의 Services ID, 예: com.hoonjaepark.vibelab.web)
 *   - AuthKey_XXXXXX.p8 파일 경로
 *
 * 사용:
 *   node scripts/apple-client-secret.mjs \
 *     --team VC5L9S5QPX \
 *     --kid ABC123DEFG \
 *     --sid com.hoonjaepark.vibelab.web \
 *     --p8 ~/Downloads/AuthKey_ABC123DEFG.p8
 *
 * ⚠️ 생성된 JWT 는 최대 6개월 만료. 만료 전 재실행해 Supabase 에 갱신 필요.
 * 의존성 없이 Node 내장 crypto 만 사용(설치 불필요).
 */
import { readFileSync } from 'node:fs';
import { createSign } from 'node:crypto';

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

const teamId = arg('team');
const keyId = arg('kid');
const serviceId = arg('sid');
const p8Path = arg('p8');

if (!teamId || !keyId || !serviceId || !p8Path) {
  console.error('누락된 인자가 있어요. 사용법:');
  console.error(
    '  node scripts/apple-client-secret.mjs --team <TEAM_ID> --kid <KEY_ID> --sid <SERVICE_ID> --p8 <.p8 경로>',
  );
  process.exit(1);
}

const privateKey = readFileSync(p8Path.replace(/^~/, process.env.HOME ?? ''), 'utf8');

function base64url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

const now = Math.floor(Date.now() / 1000);
const SIX_MONTHS = 60 * 60 * 24 * 180; // Apple 최대 허용

// ⚠️ 알고리즘은 반드시 ES256(P-256+SHA-256). Apple Sign in with Apple 사양이 강제하며,
//    ES384/512 로 바꾸면 Apple 이 토큰을 거부함. 외부 시스템(Apple) 요구사항이므로 변경 불가.
const header = { alg: 'ES256', kid: keyId };
const payload = {
  iss: teamId,
  iat: now,
  exp: now + SIX_MONTHS,
  aud: 'https://appleid.apple.com',
  sub: serviceId,
};

const signingInput = `${base64url(JSON.stringify(header))}.${base64url(JSON.stringify(payload))}`;

// ES256 서명 — DER → JOSE(R||S) 변환 필요
const signer = createSign('SHA256');
signer.update(signingInput);
const derSignature = signer.sign({ key: privateKey, dsaEncoding: 'ieee-p1363' }); // Node 가 JOSE 포맷 직접 생성

const jwt = `${signingInput}.${base64url(derSignature)}`;

console.log('\n✅ Apple Client Secret (JWT) — Supabase Apple provider 의 "Secret Key" 칸에 붙여넣으세요:\n');
console.log(jwt);
console.log(
  `\n만료: ${new Date((now + SIX_MONTHS) * 1000).toISOString()} (약 6개월 후 — 재생성 필요)\n`,
);

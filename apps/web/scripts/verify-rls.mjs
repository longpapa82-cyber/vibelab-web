/**
 * RLS / 권한 경계 운영 검증 스크립트 (BL-1)
 * ------------------------------------------------------------------
 * codex 오픈 점검 B-01/B-02 의 "권한 분리 증거"를 실제 운영 DB 에 대해 확보한다.
 * 앱 UI 를 거치지 않고 Supabase REST(PostgREST)를 직접 호출해 RLS 그 자체를 검증한다.
 *
 * 검증 주체:
 *   - anon        : 비로그인 (NEXT_PUBLIC_SUPABASE_ANON_KEY 만)
 *   - userA, userB: 서로 다른 일반 로그인 사용자
 *   - (admin 은 admin-api Edge Function 별도 — 이 스크립트는 테이블 RLS 에 집중)
 *
 * 핵심 원칙: "해서는 안 되는 일"을 의도적으로 시도하고, 거부되면 PASS.
 *   - DELETE 는 error 가 없어도 0행일 수 있으므로 "재조회로 실제 존재 여부" 확인.
 *   - UPDATE 는 변경 후 값이 그대로인지 재조회로 확인.
 *
 * 사용법:
 *   cd apps/web
 *   RLS_USER_A_EMAIL=... RLS_USER_A_PASSWORD=... \
 *   RLS_USER_B_EMAIL=... RLS_USER_B_PASSWORD=... \
 *   node scripts/verify-rls.mjs
 *
 *   (전용 테스트 계정 2개를 쓰고, 끝나면 생성한 테스트 작품은 자동 정리한다.
 *    심사계정과 분리된 쓰고 버릴 계정을 권장.)
 */

import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));

// --- env 로드 (.env.local 수동 파싱, dotenv 의존 없이) ---
function loadEnv() {
  const env = { ...process.env };
  try {
    const raw = readFileSync(join(__dirname, '..', '.env.local'), 'utf8');
    for (const line of raw.split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && env[m[1]] === undefined) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  } catch {
    /* .env.local 없으면 process.env 만 사용 */
  }
  return env;
}

const env = loadEnv();
const URL = env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const A_EMAIL = env.RLS_USER_A_EMAIL;
const A_PW = env.RLS_USER_A_PASSWORD;
const B_EMAIL = env.RLS_USER_B_EMAIL;
const B_PW = env.RLS_USER_B_PASSWORD;

if (!URL || !ANON) {
  console.error('✗ NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY 가 필요합니다 (.env.local).');
  process.exit(2);
}
if (!A_EMAIL || !A_PW || !B_EMAIL || !B_PW) {
  console.error('✗ RLS_USER_A_EMAIL/PASSWORD, RLS_USER_B_EMAIL/PASSWORD 환경변수가 필요합니다.');
  console.error('  전용 테스트 계정 2개(서로 다른 사용자)를 지정하세요.');
  process.exit(2);
}

// --- 결과 집계 ---
const results = [];
function record(name, pass, detail) {
  results.push({ name, pass, detail });
  const mark = pass ? '✅ PASS' : '❌ FAIL';
  console.log(`${mark}  ${name}${detail ? ` — ${detail}` : ''}`);
}

function anonClient() {
  return createClient(URL, ANON, { auth: { persistSession: false } });
}

async function signIn(email, password) {
  const c = createClient(URL, ANON, { auth: { persistSession: false } });
  const { data, error } = await c.auth.signInWithPassword({ email, password });
  if (error || !data?.user) throw new Error(`로그인 실패(${email}): ${error?.message}`);
  return { client: c, userId: data.user.id };
}

// ==================================================================
async function main() {
  console.log(`\n🔍 RLS 검증 시작 — ${URL}\n`);

  const anon = anonClient();
  const A = await signIn(A_EMAIL, A_PW);
  const B = await signIn(B_EMAIL, B_PW);
  console.log(`   userA=${A.userId}\n   userB=${B.userId}\n`);

  // 정리 대상(생성한 테스트 작품 id)
  let testPostId = null;

  try {
    // ── 1. userA 가 자기 작품을 생성 (정상 경로, PASS 기대) ───────────
    {
      const { data, error } = await A.client
        .from('posts')
        .insert({
          author_id: A.userId,
          title: '[RLS-TEST] 삭제될 임시 작품',
          post_type: 'web',
          description: 'rls verify temp',
          link_url: 'https://example.com/rls-test',
        })
        .select('id')
        .single();
      if (error || !data) {
        record('userA 자기 작품 생성(정상)', false, `생성 실패: ${error?.message}`);
      } else {
        testPostId = data.id;
        record('userA 자기 작품 생성(정상)', true, `postId=${testPostId}`);
      }
    }

    if (!testPostId) {
      console.error('\n테스트 작품 생성 실패로 이후 IDOR 검증을 건너뜁니다. posts INSERT RLS 를 먼저 확인하세요.');
    } else {
      // ── 2. userB 가 userA 의 작품을 UPDATE 시도 (거부 기대) ──────────
      {
        await B.client.from('posts').update({ title: '[HACKED by B]' }).eq('id', testPostId);
        // error 유무와 무관하게 "실제 값이 바뀌었는지" 재조회로 확인
        const { data: after } = await anon.from('posts').select('title').eq('id', testPostId).single();
        const hacked = after?.title === '[HACKED by B]';
        record('userB → userA 작품 UPDATE 거부(IDOR)', !hacked, hacked ? '⚠️ 타인 작품이 수정됨!' : '값 불변 확인');
      }

      // ── 3. userB 가 userA 의 작품을 DELETE 시도 (거부 기대) ──────────
      {
        await B.client.from('posts').delete().eq('id', testPostId);
        // 0행 삭제여도 error 없음 → 재조회로 존재 확인
        const { data: still } = await anon.from('posts').select('id').eq('id', testPostId).maybeSingle();
        const deleted = !still;
        record('userB → userA 작품 DELETE 거부(IDOR)', !deleted, deleted ? '⚠️ 타인 작품이 삭제됨!' : '행 여전히 존재');
      }

      // ── 4. userB 가 INSERT 시 author_id 를 userA 로 위조 (거부 기대) ──
      {
        const { data, error } = await B.client
          .from('posts')
          .insert({ author_id: A.userId, title: '[RLS-TEST] 위조 작성자', post_type: 'web', link_url: 'https://example.com/forge' })
          .select('id')
          .maybeSingle();
        const forged = !!data?.id;
        record('userB INSERT 작성자 위조 거부', !forged, forged ? '⚠️ author_id 위조 성공!' : '위조 INSERT 거부됨');
        if (data?.id) await A.client.from('posts').delete().eq('id', data.id).eq('author_id', A.userId);
      }
    }

    // ── 5. userB 가 자신의 is_admin 을 true 로 상승 시도 (거부 기대) ──
    {
      await B.client.from('profiles').update({ is_admin: true }).eq('id', B.userId);
      const { data: prof } = await B.client.from('profiles').select('is_admin').eq('id', B.userId).maybeSingle();
      const escalated = prof?.is_admin === true;
      record('userB 권한상승(is_admin) 거부', !escalated, escalated ? '⚠️ 관리자 권한 획득!' : 'is_admin 변경 거부');
      if (escalated) await B.client.from('profiles').update({ is_admin: false }).eq('id', B.userId);
    }

    // ── 6. anon(비로그인)이 민감 필드(email) 직접 SELECT 시도 (거부/필터 기대) ─
    {
      const { data, error } = await anon.from('profiles').select('id,email').limit(1);
      // email 컬럼 자체가 없거나(select 거부), 반환돼도 null 이어야 정상
      const leaked = Array.isArray(data) && data.some((r) => r.email);
      record('anon 이메일 민감필드 노출 차단', !leaked, error ? `select 거부(${error.code})` : leaked ? '⚠️ email 노출!' : 'email 미노출');
    }

    // ── 7. anon 이 임의 작품 INSERT 시도 (거부 기대) ─────────────────
    {
      const { data, error } = await anon
        .from('posts')
        .insert({ author_id: A.userId, title: '[RLS-TEST] anon insert', post_type: 'web', link_url: 'https://example.com/anon' })
        .select('id')
        .maybeSingle();
      const inserted = !!data?.id;
      record('anon 작품 INSERT 거부', !inserted, inserted ? '⚠️ 비로그인 작성 성공!' : error ? `거부(${error.code})` : '거부됨');
      if (data?.id) await A.client.from('posts').delete().eq('id', data.id).eq('author_id', A.userId);
    }

    // ── 8. userB 가 userA 의 follow 관계 등 타인 관계 삭제 시도 (거부 기대) ─
    {
      // userA 가 userB 를 팔로우하는 관계를 만든 뒤, userB 가 그 관계를 지울 수 있는지(거부 기대)
      await A.client.from('follows').insert({ follower_id: A.userId, following_id: B.userId });
      await B.client.from('follows').delete().match({ follower_id: A.userId, following_id: B.userId });
      const { data: rel } = await anon
        .from('follows')
        .select('follower_id')
        .match({ follower_id: A.userId, following_id: B.userId })
        .maybeSingle();
      const relDeleted = !rel;
      record('userB → userA 관계(follow) 삭제 거부', !relDeleted, relDeleted ? '⚠️ 타인 관계 삭제됨!' : '관계 유지');
      // 정리: userA 가 자기 관계 삭제(정상 경로)
      await A.client.from('follows').delete().match({ follower_id: A.userId, following_id: B.userId });
    }
  } finally {
    // 정리: 테스트 작품 삭제 (userA 본인 경로)
    if (testPostId) {
      await A.client.from('posts').delete().eq('id', testPostId).eq('author_id', A.userId);
      const { data: left } = await anon.from('posts').select('id').eq('id', testPostId).maybeSingle();
      console.log(`\n🧹 정리: 테스트 작품 ${left ? '삭제 실패(수동 확인 필요: ' + testPostId + ')' : '삭제 완료'}`);
    }
  }

  // ── 요약 ──────────────────────────────────────────────────────
  const fails = results.filter((r) => !r.pass);
  console.log('\n──────────────────────────────────────────');
  console.log(`결과: ${results.length - fails.length}/${results.length} PASS`);
  if (fails.length) {
    console.log('\n🔴 실패(권한 경계 취약 가능성):');
    for (const f of fails) console.log(`   - ${f.name}: ${f.detail}`);
    console.log('\n→ RLS 정책을 수정하기 전에는 정식 오픈하지 마세요.');
    process.exit(1);
  }
  console.log('\n🟢 모든 권한 경계 검증 통과 — BL-1 의 RLS 측면 증거 확보.');
  console.log('   남은 수동 검증: admin-api(비관리자 401/403), send-otp 레이트리밋, delete-account 파기범위.');
  process.exit(0);
}

main().catch((e) => {
  console.error('\n✗ 스크립트 오류:', e.message);
  process.exit(2);
});

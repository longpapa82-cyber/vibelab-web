/**
 * 홈페이지 실데이터 페치 (목업→실데이터, Phase 1).
 * 빌드타임에 Supabase 공개 작품(status='active')을 랭킹순으로 읽어
 * src/generated/home-data.json 을 생성. Showcase/Hero 가 하드코딩 배열 대신 사용.
 *
 * 전략(사용자 결정): 실데이터 우선 + 부족 시 예시 보강.
 *  - 실작품 >= TARGET → 실데이터만
 *  - 실작품 < TARGET → 실작품 + 예시(SAMPLE)로 보충, hasSample=true
 * env 미설정/조회 실패/0건 → 예시만(홈이 안 깨짐). P1-1 graceful 패턴.
 *
 * env: VIBELAB_SUPABASE_URL, VIBELAB_SUPABASE_ANON_KEY (anon=공개키, RLS 로 active 공개분만)
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createClient } from '@supabase/supabase-js';

const ROOT = new URL('..', import.meta.url).pathname;
const OUT_DIR = join(ROOT, 'src', 'generated');
const OUT_FILE = join(OUT_DIR, 'home-data.json');
const TARGET = 9; // featured 1 + works 8

const SUPABASE_URL = process.env.VIBELAB_SUPABASE_URL;
const SUPABASE_ANON = process.env.VIBELAB_SUPABASE_ANON_KEY;

// 예시(실작품 부족 시 보충). 앱 data.ts 미러 — isSample 로 표시.
// cover(그라데이션 키)·wide(에디토리얼 리듬)는 UI 장식이라 예시에만 둠.
const SAMPLE = [
  { title: 'Flowboard', tagline: '칸반 + AI 자동 분류 태스크 보드', maker: 'yuna.codes', votes: 341, comments: 51, tags: ['AI', 'Next'], type: 'web', cover: 'b', img: '1611224923853-80b023f02d71', isSample: true },
  { title: 'Prism UI', tagline: '복붙하는 그라데이션 컴포넌트 킷', maker: 'leo.design', votes: 298, comments: 45, tags: ['디자인', 'CSS'], type: 'web', cover: 'c', img: '1618005182384-a83a8bd57fbe', isSample: true },
  { title: 'Lumina', tagline: 'AI 레시피 추천 — 냉장고 재료로 요리 완성', maker: 'jiwon.dev', votes: 284, comments: 42, tags: ['AI', 'React'], type: 'web', cover: 'd', img: '1495195134817-aeb325a55b65', wide: true, isSample: true },
  { title: 'Breathe', tagline: '호흡 애니메이션 명상 타이머', maker: 'minho', votes: 224, comments: 29, tags: ['웰니스'], type: 'app', cover: 'e', img: '1506126613408-eca07ce68773', isSample: true },
  { title: 'Habitual', tagline: '스트릭 시각화 습관 추적기', maker: 'dana_w', votes: 203, comments: 27, tags: ['생산성'], type: 'app', cover: 'f', img: '1484480974693-6ca0a78fb36b', isSample: true },
  { title: 'Moodwave', tagline: '감정 기반 음악 큐레이션 플레이어', maker: 'sora_kim', votes: 198, comments: 23, tags: ['음악', 'RN'], type: 'app', cover: 'g', img: '1511379938547-c1f69419868d', wide: true, isSample: true },
  { title: 'Snaplytics', tagline: '한 줄 코드로 붙이는 실시간 분석', maker: 'alex_p', votes: 189, comments: 34, tags: ['데이터', 'JS'], type: 'web', cover: 'h', img: '1551288049-bebda4e38f71', isSample: true },
  { title: 'Daily', tagline: '3초 만에 기록하는 미니멀 가계부', maker: 'coin_fox', votes: 156, comments: 18, tags: ['생산성'], type: 'app', cover: 'i', img: '1554224155-6726b3ff858f', isSample: true },
];
const SAMPLE_FEATURED = {
  title: 'PixelForge', tagline: '텍스트로 픽셀 아트를 생성하는 캔버스',
  maker: 'dev_bear', votes: 412, comments: 67, tags: ['게임', 'Canvas'], type: 'web', cover: 'a',
  img: '1550745165-9bc0b252726f', works: 7, followers: 1240, isSample: true,
};

const COVERS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'];

// 실작품 row → Showcase Work 카드. UGC(제목·설명·닉네임)는 그대로 쓰되
// 렌더는 React 가 이스케이프하므로 안전. thumbnail_url 은 http(s)만 통과.
function toCard(row, idx) {
  const maker = row.profiles?.nickname || '익명 메이커';
  const thumb = safeHttpUrl(row.thumbnail_url);
  return {
    id: row.id, // /post/{id} 링크용(바이럴 루프 연계)
    title: row.title,
    tagline: row.description || `${maker}님의 ${row.post_type === 'app' ? '앱' : '웹'} 작품`,
    maker,
    votes: row.like_count ?? 0,
    comments: row.comment_count ?? 0,
    tags: Array.isArray(row.tags) ? row.tags.slice(0, 2) : [],
    type: row.post_type === 'app' ? 'app' : 'web',
    cover: COVERS[idx % COVERS.length],
    thumb, // 실제 Storage 썸네일(없으면 null → UI 폴백)
    isSample: false,
  };
}

// href/src 에 쓸 URL 은 http(s) 만 허용(javascript:/data: 차단). P1-1 safeUrl 미러.
function safeHttpUrl(raw) {
  try {
    const u = new URL(String(raw));
    if (u.protocol === 'http:' || u.protocol === 'https:') return u.href;
  } catch {
    /* 상대/잘못된 URL → null */
  }
  return null;
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });

  let real = [];
  if (SUPABASE_URL && SUPABASE_ANON) {
    try {
      const supabase = createClient(SUPABASE_URL, SUPABASE_ANON, { auth: { persistSession: false } });
      // 랭킹 근사: 좋아요 많고 최신. 상위 TARGET 개.
      const { data, error } = await supabase
        .from('posts')
        .select('id, title, description, thumbnail_url, post_type, tags, like_count, comment_count, profiles:author_id(nickname)')
        .eq('status', 'active')
        .order('like_count', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(TARGET);
      if (error) {
        console.log(`⚠ fetch-home-data: 조회 실패 — ${error.message} (예시로 폴백)`);
      } else if (data) {
        real = data.map(toCard);
      }
    } catch (e) {
      console.log(`⚠ fetch-home-data: ${e?.message ?? e} (예시로 폴백)`);
    }
  } else {
    console.log('⚠ fetch-home-data: Supabase env 미설정 — 예시로 폴백');
  }

  // 실데이터 우선 + 부족 시 예시 보충.
  let cards;
  let hasSample;
  if (real.length >= TARGET) {
    cards = real.slice(0, TARGET);
    hasSample = false;
  } else {
    const need = TARGET - real.length;
    const fillers = [SAMPLE_FEATURED, ...SAMPLE].slice(0, need);
    cards = [...real, ...fillers];
    hasSample = fillers.length > 0;
  }

  // 첫 카드=피처드(🏆 #1), 나머지=그리드.
  const featured = cards[0];
  const works = cards.slice(1);

  const payload = {
    featured,
    works,
    hasSample, // 디스클레이머 정직 표기용(예시 섞임 여부)
    realCount: real.length,
    generatedHint: 'build-time snapshot', // 타임스탬프는 빌드 결정성 위해 생략
  };

  await writeFile(OUT_FILE, JSON.stringify(payload, null, 2), 'utf8');
  console.log(`✓ home-data.json 생성 — 실작품 ${real.length} + 예시 ${TARGET - real.length} (hasSample=${hasSample})`);
}

await main();

/**
 * 작품별 정적 랜딩 페이지 생성 (P1).
 * 빌드타임에 Supabase 공개 작품(status='active')을 읽어 dist/post/{id}/index.html 을 생성.
 * 각 페이지는:
 *  - 작품 고유 OG/Twitter 카드(공유 시 썸네일·제목 미리보기 = 무료 광고)
 *  - Smart App Banner(iOS) + 유니버설 링크(앱 설치 시 /post/{id} 가 앱으로 열림)
 *  - "앱에서 보기"·"작품 보러가기" CTA
 * React 번들 미로드(KISS). 썸네일 없으면 기본 배너로 폴백.
 *
 * env: VIBELAB_SUPABASE_URL, VIBELAB_SUPABASE_ANON_KEY (anon key=공개키, 빌드에 안전)
 *      미설정 시 조용히 스킵(홈만 배포). 빌드 실패시키지 않음.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { SITE, STORES } from '../src/constants/site.shared.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const DIST = join(ROOT, 'dist');
const origin = SITE.origin.replace(/\/$/, '');
const FALLBACK_OG = `${origin}/assets/og-banner.jpg?v=1`;
const APP_STORE_ID = '6841915325'; // apple-itunes-app Smart App Banner
const MAX_POSTS = 500; // 폭주 방지 상한(초과 시 최신순 상한까지)

const SUPABASE_URL = process.env.VIBELAB_SUPABASE_URL;
const SUPABASE_ANON = process.env.VIBELAB_SUPABASE_ANON_KEY;

// HTML 이스케이프 — 작품 제목·설명이 메타/본문에 들어가므로 XSS·깨짐 방지.
function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// og:description 은 과도하게 길면 잘림 — 160자 내로 정리.
function clip(s, n = 160) {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
}

// <script> 안(JSON-LD)에 JSON 을 박을 때는 </script> 조기종료·XSS 를 막아야 한다.
// UGC(작품 제목 등)에 '<','>','&' 나 U+2028/2029 가 섞이면 스크립트 컨텍스트가 깨짐.
function safeJson(v) {
  return JSON.stringify(v)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

// href/src/og:image 에 쓸 URL 은 http(s) 스킴만 허용(javascript:, data: 등 차단).
// UGC(link_url·thumbnail_url)는 신뢰 불가 — 파싱 실패/비http 는 null 로 폴백.
function safeUrl(raw) {
  try {
    const u = new URL(String(raw));
    if (u.protocol === 'http:' || u.protocol === 'https:') return u.href;
  } catch {
    /* 상대경로·잘못된 URL → null */
  }
  return null;
}

function pageHtml(post, makerName) {
  const title = esc(post.title);
  const desc = clip(post.description || `${makerName}님이 바이브코딩으로 만든 작품`);
  // UGC URL 은 스킴 검증 후 사용. 통과 못 하면 썸네일은 기본 배너, 링크는 작품페이지 자신으로 폴백.
  const safeThumb = safeUrl(post.thumbnail_url);
  const ogImage = safeThumb ? esc(safeThumb) : FALLBACK_OG;
  const url = `${origin}/post/${post.id}`;
  const workLink = esc(safeUrl(post.link_url) || url);
  const maker = esc(makerName);
  const typeLabel = post.post_type === 'app' ? 'APP' : 'WEB';
  const appStoreUrl = STORES?.ios?.url || `https://apps.apple.com/app/id${APP_STORE_ID}`;

  return `<!doctype html>
<html lang="ko">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title} — 바이브랩</title>
    <meta name="description" content="${esc(desc)}" />
    <link rel="canonical" href="${url}" />

    <!-- iOS Smart App Banner: 사파리에서 "앱에서 열기" 배너. 유니버설 링크와 함께 앱으로 유도. -->
    <meta name="apple-itunes-app" content="app-id=${APP_STORE_ID}, app-argument=${url}" />

    <!-- 작품 고유 OG — 공유 시 썸네일·제목 미리보기(바이럴 핵심) -->
    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="바이브랩" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${esc(desc)}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:locale" content="ko_KR" />
    <meta property="og:image" content="${ogImage}" />
    <meta property="og:image:alt" content="${title} — 바이브랩 작품" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${title}" />
    <meta name="twitter:description" content="${esc(desc)}" />
    <meta name="twitter:image" content="${ogImage}" />

    <!-- 구조화 데이터: CreativeWork -->
    <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@type": "CreativeWork",
        "name": ${safeJson(post.title)},
        "url": "${url}",
        "creator": { "@type": "Person", "name": ${safeJson(makerName)} }${
          safeThumb ? `,\n        "image": ${safeJson(safeThumb)}` : ''
        }
      }
    </script>

    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;700&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
    <style>
      :root {
        --accent: #6366F1;
        --ink: #0d0f1a;
        --muted: #6b7084;
        --surface: rgba(255, 255, 255, 0.72);
        --line: rgba(13, 15, 26, 0.08);
      }
      * { box-sizing: border-box; margin: 0; padding: 0; }
      body {
        font-family: Inter, -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', sans-serif;
        color: var(--ink);
        background:
          radial-gradient(1200px 600px at 10% -10%, rgba(99,102,241,0.18), transparent 60%),
          radial-gradient(900px 500px at 110% 10%, rgba(45,212,191,0.14), transparent 55%),
          #f6f7fb;
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 24px;
        -webkit-font-smoothing: antialiased;
      }
      .card {
        width: 100%;
        max-width: 480px;
        background: var(--surface);
        backdrop-filter: blur(20px);
        -webkit-backdrop-filter: blur(20px);
        border: 1px solid rgba(255,255,255,0.6);
        border-radius: 28px;
        box-shadow: 0 24px 60px -20px rgba(13,15,26,0.28);
        overflow: hidden;
      }
      .brand {
        display: flex; align-items: center; gap: 8px;
        padding: 18px 22px 0;
        font-family: 'Space Grotesk', sans-serif; font-weight: 700; font-size: 18px;
      }
      .brand .dot { width: 9px; height: 9px; border-radius: 50%; background: var(--accent); }
      .brand .accent { color: var(--accent); }
      .thumb {
        margin: 16px 22px 0;
        aspect-ratio: 16 / 10;
        border-radius: 18px;
        background: #e9ebf4 center/cover no-repeat;
        border: 1px solid var(--line);
      }
      .body { padding: 20px 22px 8px; }
      .type {
        display: inline-block; font-family: 'Space Grotesk', sans-serif; font-weight: 700;
        font-size: 11px; letter-spacing: 0.08em; color: var(--accent);
        background: rgba(99,102,241,0.1); padding: 4px 10px; border-radius: 999px;
      }
      h1 {
        font-family: 'Space Grotesk', sans-serif; font-weight: 700;
        font-size: clamp(22px, 6vw, 30px); line-height: 1.15; margin: 12px 0 8px;
      }
      .maker { color: var(--muted); font-size: 14px; font-weight: 500; }
      .desc { color: var(--ink); opacity: 0.82; font-size: 15px; line-height: 1.55; margin-top: 12px; }
      .cta { display: flex; flex-direction: column; gap: 10px; padding: 18px 22px 24px; }
      .btn {
        display: flex; align-items: center; justify-content: center; gap: 8px;
        height: 52px; border-radius: 16px; font-weight: 700; font-size: 15px;
        text-decoration: none; transition: transform 0.15s ease, box-shadow 0.15s ease;
      }
      .btn:active { transform: scale(0.98); }
      .btn-primary { background: var(--ink); color: #fff; box-shadow: 0 10px 24px -8px rgba(13,15,26,0.5); }
      .btn-ghost { background: rgba(13,15,26,0.04); color: var(--ink); border: 1px solid var(--line); }
      .foot {
        text-align: center; padding: 0 22px 22px; color: var(--muted); font-size: 12px;
      }
      .foot a { color: var(--accent); text-decoration: none; font-weight: 600; }
    </style>
  </head>
  <body>
    <main class="card">
      <div class="brand"><span class="dot"></span>vibe<span class="accent">Lab</span></div>
      <div class="thumb"${safeThumb ? ` style="background-image:url('${esc(safeThumb)}')"` : ''}></div>
      <div class="body">
        <span class="type">${typeLabel}</span>
        <h1>${title}</h1>
        <p class="maker">by ${maker}</p>
        <p class="desc">${esc(desc)}</p>
      </div>
      <div class="cta">
        <!-- 유니버설 링크: 앱 설치 시 이 URL 자체가 앱으로 열림. 미설치 시 아래 CTA 로 유도. -->
        <a class="btn btn-primary" href="${appStoreUrl}">App Store에서 바이브랩 받기</a>
        <a class="btn btn-ghost" href="${workLink}" target="_blank" rel="noopener noreferrer">작품 보러가기 →</a>
      </div>
      <p class="foot">AI로 만든 작품을 공유하는 곳 · <a href="${origin}/">vibelab.link</a></p>
    </main>
  </body>
</html>
`;
}

async function main() {
  if (!SUPABASE_URL || !SUPABASE_ANON) {
    console.log('⚠ generate-post-pages: Supabase env 미설정 — 작품 페이지 스킵(홈만 배포)');
    return;
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON, {
    auth: { persistSession: false },
  });

  // 공개 작품 + 작성자 닉네임. RLS(anon)가 active 공개분만 허용.
  // created_at·updated_at 은 sitemap lastmod(SEO 신선도 신호)용.
  const { data, error } = await supabase
    .from('posts')
    .select('id, title, description, thumbnail_url, link_url, post_type, author_id, created_at, profiles:author_id(nickname)')
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .limit(MAX_POSTS);

  if (error) {
    console.log(`⚠ generate-post-pages: 조회 실패 — ${error.message} (작품 페이지 스킵)`);
    return;
  }
  if (!data || data.length === 0) {
    console.log('⚠ generate-post-pages: 공개 작품 0건 — 스킵');
    return;
  }

  let count = 0;
  const manifest = []; // sitemap lastmod 용 {id, lastmod}
  for (const post of data) {
    const makerName = post.profiles?.nickname || '익명 메이커';
    const dir = join(DIST, 'post', post.id);
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, 'index.html'), pageHtml(post, makerName), 'utf8');
    // created_at(ISO) → lastmod. 날짜 파싱 실패 시 생략.
    const lastmod = typeof post.created_at === 'string' ? post.created_at.slice(0, 10) : null;
    manifest.push({ id: post.id, lastmod });
    count++;
  }
  // sitemap 빌더가 읽을 매니페스트(Supabase 재조회 없이 lastmod 제공).
  await writeFile(join(DIST, 'post', '_manifest.json'), JSON.stringify(manifest), 'utf8');
  console.log(`✓ 작품 페이지 ${count}개 생성 + _manifest.json (dist/post/)`);
}

await main();

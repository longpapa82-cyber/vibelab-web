/**
 * 메이커별 프로필 정적 랜딩 페이지 생성 (P1 바이럴 루프 확장).
 * 빌드타임에 Supabase 공개 작품(status='active')을 author_id 로 그룹핑해
 * dist/u/{author_id}/index.html 을 생성.
 *
 * 설계:
 *  - profiles 테이블은 anon 직접 SELECT 가 막혀 있음(42501). 대신 posts→profiles
 *    조인으로 공개 필드(nickname·bio·avatar_url)만 안전하게 읽는다.
 *  - 즉 "작품을 1개 이상 올린 메이커"만 프로필 페이지가 생긴다(빈 프로필 색인 방지).
 *  - 각 페이지: 메이커 OG/Twitter 카드(대표작 썸네일)+ProfilePage/Person JSON-LD
 *    +Smart App Banner(iOS)+유니버설 링크(/u/{id} 가 앱으로 열림)+작품 그리드.
 * React 번들 미로드(KISS). 작품페이지(generate-post-pages)와 동일 디자인 토큰.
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
const APP_STORE_ID = '6841915325';
const MAX_POSTS = 2000; // 그룹핑 전 작품 상한(폭주 방지)
const MAX_WORKS_PER_PROFILE = 12; // 프로필당 노출 작품 수 상한(페이지 비대 방지)

const SUPABASE_URL = process.env.VIBELAB_SUPABASE_URL;
const SUPABASE_ANON = process.env.VIBELAB_SUPABASE_ANON_KEY;

// HTML 이스케이프 — 닉네임·bio·작품 제목이 메타/본문에 들어가므로 XSS·깨짐 방지.
function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function clip(s, n = 160) {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
}

// <script>(JSON-LD) 안에 JSON 을 박을 때 </script> 조기종료·XSS 차단.
function safeJson(v) {
  return JSON.stringify(v)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(new RegExp(String.fromCharCode(0x2028), 'g'), '\\u2028')
    .replace(new RegExp(String.fromCharCode(0x2029), 'g'), '\\u2029');
}

// href/src/og:image 에 쓸 URL 은 http(s) 스킴만 허용(javascript:, data: 차단).
function safeUrl(raw) {
  try {
    const u = new URL(String(raw));
    if (u.protocol === 'http:' || u.protocol === 'https:') return u.href;
  } catch {
    /* 상대경로·잘못된 URL → null */
  }
  return null;
}

// 작품 1개의 그리드 카드 마크업.
function workCard(w) {
  const url = `${origin}/post/${w.id}`;
  const thumb = safeUrl(w.thumbnail_url);
  const title = esc(w.title);
  const typeLabel = w.post_type === 'app' ? 'APP' : 'WEB';
  const bg = thumb
    ? ` style="background-image:url('${esc(thumb)}')"`
    : '';
  return `        <a class="work" href="${url}">
          <div class="work-thumb"${bg}></div>
          <div class="work-meta"><span class="work-type">${typeLabel}</span><span class="work-title">${title}</span></div>
        </a>`;
}

function pageHtml(profile) {
  const { authorId, nickname, bio, avatarUrl, works } = profile;
  const maker = esc(nickname);
  const url = `${origin}/u/${authorId}`;
  const workCount = works.length;
  const desc = clip(
    bio || `${nickname}님이 바이브코딩으로 만든 작품 ${workCount}개 · 바이브랩`
  );
  // OG 이미지 = 대표작(정렬 최상위) 썸네일, 없으면 아바타, 없으면 기본 배너.
  const heroThumb = safeUrl(works[0]?.thumbnail_url);
  const safeAvatar = safeUrl(avatarUrl);
  const ogImage = heroThumb || safeAvatar || FALLBACK_OG;
  const appStoreUrl = STORES?.ios?.url || `https://apps.apple.com/app/id${APP_STORE_ID}`;
  const initial = esc((nickname || '?').trim().charAt(0).toUpperCase() || '?');

  const worksMarkup = works.map(workCard).join('\n');

  return `<!doctype html>
<html lang="ko">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${maker} — 바이브랩 메이커</title>
    <meta name="description" content="${esc(desc)}" />
    <link rel="canonical" href="${url}" />

    <!-- iOS Smart App Banner + 유니버설 링크(/u/{id} 가 앱으로 열림) -->
    <meta name="apple-itunes-app" content="app-id=${APP_STORE_ID}, app-argument=${url}" />

    <!-- 메이커 OG — 공유 시 대표작 썸네일·이름 미리보기(바이럴) -->
    <meta property="og:type" content="profile" />
    <meta property="og:site_name" content="바이브랩" />
    <meta property="og:title" content="${maker} — 바이브랩 메이커" />
    <meta property="og:description" content="${esc(desc)}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:locale" content="ko_KR" />
    <meta property="og:image" content="${ogImage}" />
    <meta property="og:image:alt" content="${maker} — 바이브랩 메이커 프로필" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${maker} — 바이브랩 메이커" />
    <meta name="twitter:description" content="${esc(desc)}" />
    <meta name="twitter:image" content="${ogImage}" />

    <!-- 구조화 데이터: ProfilePage + Person -->
    <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@type": "ProfilePage",
        "url": "${url}",
        "mainEntity": {
          "@type": "Person",
          "name": ${safeJson(nickname)},
          "url": "${url}"${
            bio ? `,\n          "description": ${safeJson(clip(bio, 300))}` : ''
          }${safeAvatar ? `,\n          "image": ${safeJson(safeAvatar)}` : ''}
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
        align-items: flex-start;
        justify-content: center;
        padding: 40px 24px;
        -webkit-font-smoothing: antialiased;
      }
      .card {
        width: 100%;
        max-width: 560px;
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
        padding: 18px 24px 0;
        font-family: 'Space Grotesk', sans-serif; font-weight: 700; font-size: 18px;
      }
      .brand .dot { width: 9px; height: 9px; border-radius: 50%; background: var(--accent); }
      .brand .accent { color: var(--accent); }
      .hero { display: flex; align-items: center; gap: 16px; padding: 22px 24px 4px; }
      .avatar {
        width: 72px; height: 72px; border-radius: 50%; flex: 0 0 auto;
        background: linear-gradient(135deg, #6366F1, #2dd4bf) center/cover no-repeat;
        display: flex; align-items: center; justify-content: center;
        color: #fff; font-family: 'Space Grotesk', sans-serif; font-weight: 700; font-size: 30px;
        border: 1px solid rgba(255,255,255,0.7);
      }
      .hero-text { min-width: 0; }
      h1 {
        font-family: 'Space Grotesk', sans-serif; font-weight: 700;
        font-size: clamp(22px, 5.5vw, 28px); line-height: 1.15;
      }
      .count { color: var(--accent); font-size: 13px; font-weight: 600; margin-top: 4px; }
      .bio { color: var(--ink); opacity: 0.82; font-size: 14px; line-height: 1.55; padding: 10px 24px 4px; }
      .grid {
        display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px;
        padding: 16px 24px 4px;
      }
      .work {
        display: block; text-decoration: none; color: inherit;
        border: 1px solid var(--line); border-radius: 16px; overflow: hidden;
        background: rgba(255,255,255,0.5);
        transition: transform 0.15s ease, box-shadow 0.15s ease;
      }
      .work:hover { transform: translateY(-2px); box-shadow: 0 12px 28px -12px rgba(13,15,26,0.3); }
      .work-thumb {
        aspect-ratio: 16 / 10; background: #e9ebf4 center/cover no-repeat;
        border-bottom: 1px solid var(--line);
      }
      .work-meta { display: flex; align-items: center; gap: 8px; padding: 10px 12px; }
      .work-type {
        font-family: 'Space Grotesk', sans-serif; font-weight: 700; font-size: 10px;
        letter-spacing: 0.08em; color: var(--accent);
        background: rgba(99,102,241,0.1); padding: 3px 8px; border-radius: 999px; flex: 0 0 auto;
      }
      .work-title {
        font-size: 13px; font-weight: 600; white-space: nowrap;
        overflow: hidden; text-overflow: ellipsis;
      }
      .cta { display: flex; flex-direction: column; gap: 10px; padding: 18px 24px 24px; }
      .btn {
        display: flex; align-items: center; justify-content: center; gap: 8px;
        height: 52px; border-radius: 16px; font-weight: 700; font-size: 15px;
        text-decoration: none; transition: transform 0.15s ease;
      }
      .btn:active { transform: scale(0.98); }
      .btn-primary { background: var(--ink); color: #fff; box-shadow: 0 10px 24px -8px rgba(13,15,26,0.5); }
      .foot { text-align: center; padding: 0 24px 22px; color: var(--muted); font-size: 12px; }
      .foot a { color: var(--accent); text-decoration: none; font-weight: 600; }
    </style>
  </head>
  <body>
    <main class="card">
      <div class="brand"><span class="dot"></span>vibe<span class="accent">Lab</span></div>
      <div class="hero">
        <div class="avatar"${safeAvatar ? ` style="background-image:url('${esc(safeAvatar)}')"` : ''}>${safeAvatar ? '' : initial}</div>
        <div class="hero-text">
          <h1>${maker}</h1>
          <p class="count">작품 ${workCount}개</p>
        </div>
      </div>
      ${bio ? `<p class="bio">${esc(clip(bio, 200))}</p>` : ''}
      <div class="grid">
${worksMarkup}
      </div>
      <div class="cta">
        <a class="btn btn-primary" href="${appStoreUrl}">App Store에서 바이브랩 받기</a>
      </div>
      <p class="foot">AI로 만든 작품을 공유하는 곳 · <a href="${origin}/">vibelab.link</a></p>
    </main>
  </body>
</html>
`;
}

async function main() {
  if (!SUPABASE_URL || !SUPABASE_ANON) {
    console.log('⚠ generate-profile-pages: Supabase env 미설정 — 프로필 페이지 스킵(홈만 배포)');
    return;
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON, {
    auth: { persistSession: false },
  });

  // posts→profiles 조인(profiles 직접 SELECT 는 anon 불가, 조인은 공개 필드만 안전 노출).
  // RLS(anon)가 active 공개 작품만 허용. 좋아요순→대표작이 OG 썸네일 앞에 오도록.
  const { data, error } = await supabase
    .from('posts')
    .select('id, title, thumbnail_url, post_type, author_id, created_at, like_count, profiles:author_id(nickname, bio, avatar_url)')
    .eq('status', 'active')
    .order('like_count', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(MAX_POSTS);

  if (error) {
    console.log(`⚠ generate-profile-pages: 조회 실패 — ${error.message} (프로필 페이지 스킵)`);
    return;
  }
  if (!data || data.length === 0) {
    console.log('⚠ generate-profile-pages: 공개 작품 0건 — 스킵');
    return;
  }

  // author_id 로 그룹핑. 각 메이커의 작품들 + 프로필 메타.
  const byAuthor = new Map();
  for (const post of data) {
    if (!post.author_id) continue;
    const prof = post.profiles;
    if (!prof) continue; // 프로필 없는(삭제된) 작성자 스킵
    let entry = byAuthor.get(post.author_id);
    if (!entry) {
      entry = {
        authorId: post.author_id,
        nickname: prof.nickname || '익명 메이커',
        bio: prof.bio || '',
        avatarUrl: prof.avatar_url || null,
        works: [],
        lastmod: null,
      };
      byAuthor.set(post.author_id, entry);
    }
    if (entry.works.length < MAX_WORKS_PER_PROFILE) {
      entry.works.push({
        id: post.id,
        title: post.title,
        thumbnail_url: post.thumbnail_url,
        post_type: post.post_type,
      });
    }
    // lastmod = 그 메이커 작품 중 가장 최근 created_at.
    const d = typeof post.created_at === 'string' ? post.created_at.slice(0, 10) : null;
    if (d && (!entry.lastmod || d > entry.lastmod)) entry.lastmod = d;
  }

  let count = 0;
  const manifest = []; // sitemap lastmod 용 {id, lastmod}
  for (const entry of byAuthor.values()) {
    const dir = join(DIST, 'u', entry.authorId);
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, 'index.html'), pageHtml(entry), 'utf8');
    manifest.push({ id: entry.authorId, lastmod: entry.lastmod });
    count++;
  }
  await writeFile(join(DIST, 'u', '_manifest.json'), JSON.stringify(manifest), 'utf8');
  console.log(`✓ 프로필 페이지 ${count}개 생성 + _manifest.json (dist/u/)`);
}

await main();

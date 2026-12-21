/**
 * sitemap.xml 생성 — dist/ 의 정적 페이지를 스캔해 URL 목록 작성.
 * W0: 홈만. W5(블로그) 추가 시 dist/blog/ 재귀 스캔 확장.
 */
import { writeFile, readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { SITE } from '../src/constants/site.shared.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const DIST = join(ROOT, 'dist');
const origin = SITE.origin.replace(/\/$/, '');

/** dist/blog/ 이 있으면 인덱스(0.9)+포스트(0.7)를 URL로 추가. */
async function blogUrls() {
  try {
    const files = await readdir(join(DIST, 'blog'));
    const urls = [];
    if (files.includes('index.html')) {
      urls.push({ loc: `${origin}/blog/`, priority: '0.9', changefreq: 'weekly' });
    }
    for (const f of files.filter((f) => f.endsWith('.html') && f !== 'index.html')) {
      urls.push({ loc: `${origin}/blog/${f}`, priority: '0.7', changefreq: 'monthly' });
    }
    return urls;
  } catch {
    return [];
  }
}

/** dist/post/{id}/ 작품 페이지들을 URL 로 추가(각 작품 0.8·daily).
 *  generate-post-pages 가 남긴 _manifest.json 에서 lastmod(작품 created_at) 를 읽는다. */
async function postUrls() {
  try {
    const entries = await readdir(join(DIST, 'post'), { withFileTypes: true });
    // 작품 id = 디렉터리만(_manifest.json 같은 파일 제외).
    const ids = entries.filter((e) => e.isDirectory()).map((e) => e.name);
    // lastmod 맵 로드(없어도 됨).
    let lastmodById = {};
    try {
      const raw = await readFile(join(DIST, 'post', '_manifest.json'), 'utf8');
      for (const m of JSON.parse(raw)) if (m.id && m.lastmod) lastmodById[m.id] = m.lastmod;
    } catch {
      /* 매니페스트 없음 → lastmod 생략 */
    }
    return ids.map((id) => ({
      loc: `${origin}/post/${id}`,
      priority: '0.8',
      changefreq: 'daily',
      lastmod: lastmodById[id],
    }));
  } catch {
    return [];
  }
}

/** dist/u/{author_id}/ 프로필 페이지들을 URL 로 추가(각 프로필 0.7·weekly).
 *  generate-profile-pages 가 남긴 _manifest.json 에서 lastmod(최근 작품일) 를 읽는다. */
async function profileUrls() {
  try {
    const entries = await readdir(join(DIST, 'u'), { withFileTypes: true });
    const ids = entries.filter((e) => e.isDirectory()).map((e) => e.name);
    let lastmodById = {};
    try {
      const raw = await readFile(join(DIST, 'u', '_manifest.json'), 'utf8');
      for (const m of JSON.parse(raw)) if (m.id && m.lastmod) lastmodById[m.id] = m.lastmod;
    } catch {
      /* 매니페스트 없음 → lastmod 생략 */
    }
    return ids.map((id) => ({
      loc: `${origin}/u/${id}`,
      priority: '0.7',
      changefreq: 'weekly',
      lastmod: lastmodById[id],
    }));
  } catch {
    return [];
  }
}

const urls = [
  { loc: `${origin}/`, priority: '1.0', changefreq: 'weekly' },
  ...(await blogUrls()),
  ...(await postUrls()),
  ...(await profileUrls()),
];

const xml =
  `<?xml version="1.0" encoding="UTF-8"?>\n` +
  `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  urls
    .map((u) => {
      const lastmod = u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : '';
      return `  <url><loc>${u.loc}</loc>${lastmod}<changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`;
    })
    .join('\n') +
  `\n</urlset>\n`;

await writeFile(join(DIST, 'sitemap.xml'), xml, 'utf8');
console.log(`✓ sitemap.xml (${urls.length} urls)`);

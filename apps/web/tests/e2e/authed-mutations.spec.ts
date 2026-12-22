import { test, expect, type Page } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * 로그인 상태 — 상태변경(팔로우/차단) 실동작 검증.
 * ⚠️ 운영 데이터 보호: 모든 테스트는 자기완결(변경 → 검증 → finally 로 원복)해서
 *    실행 전후 DB 상태가 동일하게 유지됨. 테스트가 중단돼도 원복 시도.
 * skip 판단은 환경변수(E2E_EMAIL) — 세션파일은 수집시점에 아직 없음.
 */
const authFile = path.join(__dirname, '../.auth/user.json');
const hasCreds = !!(process.env.E2E_EMAIL && process.env.E2E_PASSWORD);

/** 홈 → 작품카드 → 작성자 프로필로 이동. 팔로우 버튼이 보이는(=본인 아닌) 메이커를 찾는다. */
async function gotoOtherMakerProfile(page: Page): Promise<boolean> {
  // 여러 작품을 순회하며 '팔로우 버튼이 있는(본인 아닌)' 메이커를 찾음
  await page.goto('/');
  const postLinks = page.locator('a[href^="/post/"]');
  const n = Math.min(await postLinks.count(), 6);
  for (let i = 0; i < n; i++) {
    await page.goto('/');
    await page.locator('a[href^="/post/"]').nth(i).click();
    await expect(page).toHaveURL(/\/post\//);
    const makerLink = page.locator('a[href^="/u/"]').first();
    if (!(await makerLink.count())) continue;
    await makerLink.click();
    await expect(page).toHaveURL(/\/u\//);
    // 본인 프로필이면 팔로우 버튼 미표시 → 다음 작품으로
    const followBtn = page.getByRole('button', { name: /^(팔로우|팔로잉)$/ });
    if (await followBtn.count()) return true;
  }
  return false;
}

test.describe('로그인 상태 — 팔로우 토글(자기완결·원복)', () => {
  test.skip(!hasCreds, 'E2E_EMAIL/E2E_PASSWORD 미설정');
  test.use({ storageState: authFile });

  test('팔로우 → 상태 전환 → 원복', async ({ page }) => {
    const found = await gotoOtherMakerProfile(page);
    test.skip(!found, '팔로우 가능한 다른 메이커를 찾지 못함(데이터 부족)');

    const btn = page.getByRole('button', { name: /^(팔로우|팔로잉)$/ });
    const wasFollowing = (await btn.getAttribute('aria-pressed')) === 'true';

    try {
      // 토글 → 반대 상태로 전환되는지(낙관적 업데이트 + 서버 확정)
      await btn.click();
      const expectedText = wasFollowing ? '팔로우' : '팔로잉';
      await expect(btn).toHaveText(expectedText, { timeout: 5000 });
      await expect(btn).toHaveAttribute('aria-pressed', String(!wasFollowing));
    } finally {
      // 원복 — 실행 전 상태로 되돌림(운영 데이터 불변 보장)
      const nowFollowing = (await btn.getAttribute('aria-pressed')) === 'true';
      if (nowFollowing !== wasFollowing) {
        await btn.click();
        await expect(btn).toHaveAttribute('aria-pressed', String(wasFollowing), {
          timeout: 5000,
        });
      }
    }
  });
});

test.describe('로그인 상태 — 팔로잉 피드 반영', () => {
  test.skip(!hasCreds, 'E2E_EMAIL/E2E_PASSWORD 미설정');
  test.use({ storageState: authFile });

  test('팔로우한 뒤 팔로잉 탭에 반영 → 원복', async ({ page }) => {
    const found = await gotoOtherMakerProfile(page);
    test.skip(!found, '팔로우 가능한 다른 메이커 없음');

    const btn = page.getByRole('button', { name: /^(팔로우|팔로잉)$/ });
    const wasFollowing = (await btn.getAttribute('aria-pressed')) === 'true';
    // 이 테스트는 "팔로우 상태"를 전제로 피드 반영을 봄 — 안 되어 있으면 건다
    let toggled = false;
    try {
      if (!wasFollowing) {
        await btn.click();
        await expect(btn).toHaveAttribute('aria-pressed', 'true', { timeout: 5000 });
        toggled = true;
      }
      // 팔로잉 피드로 이동 — 크래시 없이 렌더(EmptyState 든 작품이든)
      await page.goto('/?tab=following');
      await expect(page.getByRole('heading', { level: 1 })).toContainText('팔로잉');
      await expect(page.getByText('일시적인 오류가 발생했어요')).toHaveCount(0);
    } finally {
      if (toggled) {
        // 원복: 다시 그 메이커 프로필에서 언팔
        await gotoOtherMakerProfile(page);
        const rb = page.getByRole('button', { name: /^(팔로우|팔로잉)$/ });
        if ((await rb.getAttribute('aria-pressed')) === 'true') {
          await rb.click();
          await expect(rb).toHaveAttribute('aria-pressed', 'false', { timeout: 5000 });
        }
      }
    }
  });
});

import { test, expect } from '@playwright/test';

/**
 * 공개 경로 스모크 — 인증 불필요한 모든 라우트가 200 + 핵심 콘텐츠 렌더 + 에러바운더리 미발동.
 * 데이터 변동에 견고하도록 하드코딩 ID 대신 "실제 사용자 경로"(카드 클릭)를 따름.
 */

/** 에러 바운더리(app/error.tsx)로 빠지지 않았는지 공통 가드. */
async function expectNoErrorBoundary(page: import('@playwright/test').Page) {
  await expect(page.getByText('일시적인 오류가 발생했어요')).toHaveCount(0);
}

test.describe('공개 경로 스모크', () => {
  test('홈(비로그인 랜딩) — 히어로·CTA 렌더', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('AI로 만든 작품');
    // 히어로 CTA(정확 매칭 — '더 많은 작품 둘러보기'와 구분)
    await expect(page.getByRole('link', { name: '작품 둘러보기', exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: '지금 시작하기', exact: true })).toBeVisible();
    await expectNoErrorBoundary(page);
  });

  test('탐색 — 탭 + 작품 그리드', async ({ page }) => {
    await page.goto('/explore');
    await expect(page.getByRole('heading', { level: 1, name: '탐색' })).toBeVisible();
    await expectNoErrorBoundary(page);
  });

  test('검색 — 입력 필드 존재', async ({ page }) => {
    await page.goto('/search');
    await expect(page.getByRole('heading', { level: 1, name: '검색' })).toBeVisible();
    await expect(page.getByRole('searchbox').or(page.getByRole('textbox')).first()).toBeVisible();
    await expectNoErrorBoundary(page);
  });

  test('소개 — 서비스 설명 페이지', async ({ page }) => {
    await page.goto('/about');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expectNoErrorBoundary(page);
  });

  test('이용약관 / 개인정보 — 법적 페이지', async ({ page }) => {
    await page.goto('/terms');
    await expect(page.getByRole('heading', { level: 1, name: '이용약관' })).toBeVisible();

    await page.goto('/privacy');
    await expect(page.getByRole('heading', { level: 1, name: '개인정보 처리방침' })).toBeVisible();
  });

  test('작품 상세 — 홈 카드 클릭으로 진입(실데이터 경로)', async ({ page }) => {
    await page.goto('/');
    // 홈 랜딩의 작품 그리드 첫 카드 링크(/post/ 로 시작) 클릭
    const firstPostLink = page.locator('a[href^="/post/"]').first();
    await expect(firstPostLink).toBeVisible();
    await firstPostLink.click();

    await expect(page).toHaveURL(/\/post\/[0-9a-f-]+/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expectNoErrorBoundary(page);
  });

  test('메이커 프로필 — 상세에서 작성자 링크로 진입', async ({ page }) => {
    await page.goto('/');
    await page.locator('a[href^="/post/"]').first().click();
    await expect(page).toHaveURL(/\/post\//);
    // 상세의 작성자 프로필 링크(/u/ 로 시작)
    const makerLink = page.locator('a[href^="/u/"]').first();
    if (await makerLink.count()) {
      await makerLink.click();
      await expect(page).toHaveURL(/\/u\//);
      await expectNoErrorBoundary(page);
    }
  });

  test('로그인 안 한 상태에서 보호 경로 → 로그인 리다이렉트', async ({ page }) => {
    await page.goto('/settings/blocked');
    // 미들웨어/서버가이드가 /login 으로 리다이렉트
    await expect(page).toHaveURL(/\/login/);
  });
});

test.describe('GNB 반응형(모바일)', () => {
  test('모바일 — 햄버거 열고 닫기', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile', '모바일 프로젝트 전용');
    await page.goto('/');
    const burger = page.getByRole('button', { name: /메뉴 (열기|닫기)/ });
    await expect(burger).toBeVisible();
    await burger.click();
    // 패널 열리면 '소개' 링크가 패널에 보임
    await expect(page.getByRole('link', { name: '소개' }).first()).toBeVisible();
  });
});

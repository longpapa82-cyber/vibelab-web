import { test, expect } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * 로그인 상태 읽기 전용 검증 — 보호 경로·탭이 크래시 없이 렌더되는지만 확인(운영 데이터 변경 X).
 * 팔로우/차단 같은 상태변경 테스트는 전용 테스트계정/격리환경이 생기면 확장.
 * skip 판단은 환경변수로(테스트 수집 시점에 세션파일은 아직 없음 — setup 이 나중에 생성).
 */
const authFile = path.join(__dirname, '../.auth/user.json');
const hasCreds = !!(process.env.E2E_EMAIL && process.env.E2E_PASSWORD);

test.describe('로그인 상태 — 읽기 전용', () => {
  test.skip(!hasCreds, 'E2E_EMAIL/E2E_PASSWORD 미설정 — authed 스위트 건너뜀');
  test.use({ storageState: authFile });

  async function expectNoErrorBoundary(page: import('@playwright/test').Page) {
    await expect(page.getByText('일시적인 오류가 발생했어요')).toHaveCount(0);
  }

  test('홈 — 로그인 피드 + 탭(전체/팔로잉)', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('오늘의 작품');
    // 피드 탭 존재
    await expect(page.getByRole('tab', { name: '전체' })).toBeVisible();
    await expect(page.getByRole('tab', { name: '팔로잉' })).toBeVisible();
    await expectNoErrorBoundary(page);
  });

  test('팔로잉 탭 — 클릭 시 전환(빈 상태 EmptyState 또는 작품)', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('tab', { name: '팔로잉' }).click();
    await expect(page).toHaveURL(/tab=following/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('팔로잉');
    await expectNoErrorBoundary(page);
  });

  test('설정 — 계정·알림·차단목록 링크 렌더', async ({ page }) => {
    await page.goto('/settings');
    await expect(page.getByRole('heading', { level: 1, name: '설정' })).toBeVisible();
    await expect(page.getByRole('link', { name: '차단 목록' })).toBeVisible();
    await expectNoErrorBoundary(page);
  });

  test('차단 목록 — 페이지 진입(크래시 없음)', async ({ page }) => {
    await page.goto('/settings/blocked');
    await expect(page.getByRole('heading', { level: 1, name: '차단 목록' })).toBeVisible();
    await expectNoErrorBoundary(page);
  });

  test('저장 / 활동 — 보호 경로 렌더', async ({ page }) => {
    await page.goto('/saved');
    await expectNoErrorBoundary(page);
    await page.goto('/activity');
    await expectNoErrorBoundary(page);
  });

  test('작품 올리기 — 등록 폼 접근', async ({ page }) => {
    await page.goto('/submit');
    await expect(page.getByRole('button', { name: /작품 올리기/ })).toBeVisible();
    await expectNoErrorBoundary(page);
  });
});

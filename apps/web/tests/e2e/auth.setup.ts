import { test as setup, expect } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * 인증 setup — 심사 계정으로 1회 로그인 후 세션(storageState)을 저장.
 * 이후 authed 테스트들이 이 세션을 재사용(매 테스트 로그인 반복 방지).
 *
 * 계정은 환경변수로 주입(하드코딩 금지). 미설정 시 authed 스위트는 skip.
 *   E2E_EMAIL / E2E_PASSWORD
 */
const authFile = path.join(__dirname, '../.auth/user.json');

setup('심사 계정 로그인 → 세션 저장', async ({ page }) => {
  const email = process.env.E2E_EMAIL;
  const password = process.env.E2E_PASSWORD;
  setup.skip(!email || !password, 'E2E_EMAIL/E2E_PASSWORD 미설정 — authed 스위트 건너뜀');

  await page.goto('/login');
  await page.getByRole('textbox', { name: '이메일' }).fill(email!);
  // 비밀번호 필드는 label '비밀번호'
  await page.locator('input[type="password"]').fill(password!);
  await page.getByRole('button', { name: /이메일로 로그인/ }).click();

  // 로그인 성공 = 홈으로 이동 + GNB 에 '로그아웃' 노출
  await page.waitForURL(/\/($|\?)/, { timeout: 15_000 });
  await expect(page.getByRole('button', { name: '로그아웃' }).first()).toBeVisible({
    timeout: 10_000,
  });

  await page.context().storageState({ path: authFile });
});

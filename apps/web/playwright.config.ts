import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright E2E — vibeLab 웹.
 * 공개 경로 스모크(인증 불필요) 우선. 인증 플로우는 storageState 로 별도 확장.
 * webServer: 이미 dev 가 떠 있으면 재사용(reuseExistingServer), 없으면 자동 기동.
 */
const PORT = 3000;
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI, // CI 에서 test.only 커밋 방지
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [['list'], ['html', { open: 'never' }]],

  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry', // 실패 재시도 시에만 trace(용량 절약)
    screenshot: 'only-on-failure',
  },

  projects: [
    // 인증 setup — 심사계정 로그인 후 세션 저장(E2E_EMAIL/PASSWORD 있을 때만 실제 수행)
    { name: 'setup', testMatch: /auth\.setup\.ts/ },

    // 공개 스모크(인증 불필요) — 데스크톱
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      testIgnore: /authed-.*\.spec\.ts/,
    },
    // 모바일 뷰포트 — GNB 햄버거·반응형 회귀 감지
    {
      name: 'mobile',
      use: { ...devices['Pixel 7'] },
      testIgnore: /authed-.*\.spec\.ts/,
    },

    // 로그인 상태(읽기전용 + 상태변경) — setup 세션 재사용(setup 선행).
    // 상태변경 테스트는 자기완결 원복이라 순차 실행(병렬 시 서로 간섭 방지).
    {
      name: 'authed',
      use: { ...devices['Desktop Chrome'] },
      testMatch: /authed-.*\.spec\.ts/,
      fullyParallel: false,
      dependencies: ['setup'],
    },
  ],

  webServer: {
    command: 'pnpm dev',
    url: BASE_URL,
    reuseExistingServer: true, // 로컬에서 이미 뜬 dev 재사용(새로 안 띄움)
    timeout: 60_000,
  },
});

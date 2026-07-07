import { defineConfig } from '@playwright/test';

/**
 * 政企通讯平台 - Playwright E2E 测试配置
 * 无头浏览器模拟真实用户场景
 */
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false, // 用例串行, 避免数据竞争
  retries: 0,
  workers: 1,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }]
  ],
  use: {
    baseURL: 'http://localhost:5173',
    headless: true,
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    trace: 'retain-on-failure',
    actionTimeout: 15_000,
    navigationTimeout: 20_000,
    // WebRTC fake 媒体流: 无头浏览器无需真实麦克风/摄像头
    launchOptions: {
      args: [
        '--use-fake-device-for-media-stream',
        '--use-fake-ui-for-media-stream',
        '--autoplay-policy=no-user-gesture-required',
        '--disable-dev-shm-usage',
        '--no-sandbox'
      ]
    },
    permissions: ['microphone', 'camera']
  },
  projects: [
    {
      name: 'chromium',
      use: { browserName: 'chromium' }
    }
  ],
  // 自动启动前端 dev server (若已运行则复用)
  webServer: {
    command: 'npm run web',
    url: 'http://localhost:5173',
    reuseExisting: true,
    timeout: 60_000,
    cwd: '/Users/qihoo/Desktop/ai'
  }
});

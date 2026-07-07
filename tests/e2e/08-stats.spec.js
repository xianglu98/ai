import { test, expect, login, gotoMenu } from './helpers.js';

/**
 * 场景8: 数据看板
 */
test.describe('数据看板', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, 'admin', 'admin123');
  });

  test('查看通讯数据看板统计卡', async ({ page }) => {
    await gotoMenu(page, '数据看板');
    await expect(page.locator('.ant-statistic').first()).toBeVisible({ timeout: 10000 });
  });

  test('切换时间范围到30天', async ({ page }) => {
    await gotoMenu(page, '数据看板');
    await page.waitForTimeout(800);
    const rangeSelect = page.locator('.ant-select').first();
    if (await rangeSelect.isVisible({ timeout: 3000 }).catch(() => false)) {
      await rangeSelect.click();
      await page.waitForTimeout(500);
      // 选30天
      const opt = page.locator('.ant-select-item').filter({ hasText: '30天' });
      if (await opt.isVisible({ timeout: 2000 }).catch(() => false)) {
        await opt.click();
        await page.waitForTimeout(1500);
      } else {
        await page.keyboard.press('Escape');
      }
    }
  });

  test('排行榜表格可见', async ({ page }) => {
    await gotoMenu(page, '数据看板');
    await page.waitForTimeout(1000);
    // 滚动到底部找排行卡片
    const tables = page.locator('.ant-table');
    expect(await tables.count()).toBeGreaterThan(0);
  });
});

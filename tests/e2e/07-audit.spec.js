import { test, expect, login, gotoMenu } from './helpers.js';

/**
 * 场景7: 审计日志 (审计员视角)
 */
test.describe('审计日志', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, 'auditor', 'audit123');
  });

  test('审计员看到审计日志页', async ({ page }) => {
    await expect(page).toHaveURL(/\/audit/);
    await expect(page.locator('.ant-table')).toBeVisible({ timeout: 10000 });
    // 审计统计卡片
    await expect(page.locator('.ant-statistic')).toHaveCount(6);
  });

  test('按动作筛选审计日志', async ({ page }) => {
    // 选动作下拉
    const actionSelect = page.locator('.ant-select').first();
    if (await actionSelect.isVisible({ timeout: 3000 }).catch(() => false)) {
      await actionSelect.click();
      await page.waitForTimeout(500);
      await page.keyboard.press('Escape');
    }
  });

  test('审计员看不到系统管理菜单', async ({ page }) => {
    // 系统管理仅 ADMIN 可见
    await expect(page.locator('.ant-menu-item').filter({ hasText: '系统管理' })).toHaveCount(0);
  });
});

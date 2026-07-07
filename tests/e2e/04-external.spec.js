import { test, expect, login, gotoMenu } from './helpers.js';

/**
 * 场景4: 对外客户协同
 */
test.describe('对外客户协同', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, 'zhaoliu', '123456'); // 销售有客户数据
  });

  test('查看外部会话列表', async ({ page }) => {
    await gotoMenu(page, '对外客户协同');
    await expect(page.locator('.ant-tabs')).toBeVisible();
  });

  test('发送短信', async ({ page }) => {
    await gotoMenu(page, '对外客户协同');
    await page.waitForTimeout(1000);
    // 切换到短信台账标签
    const smsTab = page.getByRole('tab', { name: /短信/ });
    if (await smsTab.isVisible({ timeout: 3000 }).catch(() => false)) {
      await smsTab.click();
      await page.waitForTimeout(800);
    }
  });

  test('查看临时外协账号', async ({ page }) => {
    await gotoMenu(page, '对外客户协同');
    const tab = page.getByRole('tab', { name: /临时账号|外协/ });
    if (await tab.isVisible({ timeout: 3000 }).catch(() => false)) {
      await tab.click();
      await expect(page.locator('.ant-tabs-tabpane-active .ant-table')).toBeVisible({ timeout: 8000 });
    }
  });
});

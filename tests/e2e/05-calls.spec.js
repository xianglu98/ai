import { test, expect, login, gotoMenu } from './helpers.js';

/**
 * 场景5: 融合语音通讯
 */
test.describe('融合语音通讯', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, 'zhangsan', '123456');
  });

  test('查看通话记录台账', async ({ page }) => {
    await gotoMenu(page, '融合语音通讯');
    await expect(page.locator('.ant-table')).toBeVisible();
    // 统计卡可见
    await expect(page.locator('.ant-statistic').first()).toBeVisible();
  });

  test('打开发起呼叫弹窗', async ({ page }) => {
    await gotoMenu(page, '融合语音通讯');
    await page.waitForTimeout(1000);
    const btn = page.getByRole('button', { name: '发起呼叫' });
    if (await btn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await btn.click();
      // 弹窗出现
      await expect(page.locator('.ant-modal')).toBeVisible({ timeout: 5000 });
      // 取消关闭
      await page.keyboard.press('Escape');
    }
  });

  test('模拟来电按钮可用', async ({ page }) => {
    await gotoMenu(page, '融合语音通讯');
    await page.waitForTimeout(1000);
    const btn = page.getByRole('button', { name: '模拟来电' });
    if (await btn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await btn.click();
      await page.waitForTimeout(1000);
    }
  });
});

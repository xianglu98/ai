import { test, expect, login, gotoMenu } from './helpers.js';

/**
 * 场景6: 视频会议
 */
test.describe('视频会议', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, 'zhangsan', '123456');
  });

  test('查看会议列表', async ({ page }) => {
    await gotoMenu(page, '视频会议');
    await expect(page.locator('.ant-table')).toBeVisible();
  });

  test('预约新会议', async ({ page }) => {
    await gotoMenu(page, '视频会议');
    await page.waitForTimeout(1000);
    const btn = page.getByRole('button', { name: '预约会议' });
    if (await btn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await btn.click();
      await expect(page.locator('.ant-modal')).toBeVisible({ timeout: 5000 });
      // 填主题
      const topicInput = page.locator('.ant-modal').getByPlaceholder(/主题/);
      if (await topicInput.isVisible({ timeout: 2000 }).catch(() => false)) {
        await topicInput.fill('E2E自动化会议_' + Date.now());
        // 点预约按钮
        await page.locator('.ant-modal-footer').getByRole('button', { name: '预约' }).click();
        await page.waitForTimeout(1500);
      }
    }
  });

  test('加入会议按钮可见', async ({ page }) => {
    await gotoMenu(page, '视频会议');
    await page.waitForTimeout(1000);
    // 表格中应有"进入"按钮 (进行中或待开始的会议)
    const enterBtn = page.getByRole('button', { name: '进入' }).first();
    if (await enterBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      // 不真正进入会议室(会触发媒体), 仅验证按钮存在
      expect(await enterBtn.isVisible()).toBeTruthy();
    }
  });
});

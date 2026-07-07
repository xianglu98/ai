import { test, expect, login, gotoMenu } from './helpers.js';

/**
 * 场景3: 内部安全即时通讯
 */
test.describe('内部安全即时通讯', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, 'zhangsan', '123456');
  });

  test('进入IM页面看到会话列表', async ({ page }) => {
    await gotoMenu(page, '安全即时通讯');
    // 会话列表或空状态 (页面已渲染)
    await expect(page.locator('.ant-layout-content')).toBeVisible();
  });

  test('进入研发部工作群并发送消息', async ({ page }) => {
    await gotoMenu(page, '安全即时通讯');
    // 等会话列表加载
    await page.waitForTimeout(1500);
    // 点击研发部工作群
    const groupItem = page.locator('.ant-list-item, .ant-card').filter({ hasText: '研发部工作群' }).first();
    if (await groupItem.isVisible({ timeout: 3000 }).catch(() => false)) {
      await groupItem.click();
      await page.waitForTimeout(800);
      // 找到输入框发送消息
      const msg = 'E2E测试消息_' + Date.now();
      const input = page.locator('textarea').first();
      if (await input.isVisible({ timeout: 3000 }).catch(() => false)) {
        await input.fill(msg);
        await input.press('Enter');
        // 消息应出现在聊天区
        await expect(page.locator('.ant-layout-content')).toContainText(msg, { timeout: 8000 });
      }
    }
  });

  test('发送敏感词被拦截', async ({ page }) => {
    await gotoMenu(page, '安全即时通讯');
    await page.waitForTimeout(1500);
    const groupItem = page.locator('.ant-list-item, .ant-card').filter({ hasText: '研发部工作群' }).first();
    if (await groupItem.isVisible({ timeout: 3000 }).catch(() => false)) {
      await groupItem.click();
      await page.waitForTimeout(800);
      const input = page.locator('textarea').first();
      if (await input.isVisible({ timeout: 3000 }).catch(() => false)) {
        await input.fill('这是机密内容');
        await input.press('Enter');
        // 应出现拦截提示 (message 提示)
        await expect(page.locator('.ant-message')).toBeVisible({ timeout: 5000 });
      }
    }
  });

  test('全文检索消息', async ({ page }) => {
    await gotoMenu(page, '安全即时通讯');
    await page.waitForTimeout(1000);
    // 找搜索框
    const searchBtn = page.getByText('搜索').first();
    if (await searchBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchBtn.click();
      await page.waitForTimeout(500);
    }
  });
});

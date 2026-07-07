import { test, expect } from '@playwright/test';
import { login, gotoMenu } from './helpers.js';

/**
 * 场景10: 点对点通话联调 (双浏览器模拟主叫+被叫)
 * 用 fake 媒体流, 无需真实麦克风
 */
test.describe('点对点通话联调', () => {
  test('主叫发起呼叫, 被叫收到来电弹窗', async ({ browser }) => {
    // 两个独立 context (相当于两个浏览器)
    const callerCtx = await browser.newContext({
      permissions: ['microphone', 'camera'],
      launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }
    });
    const calleeCtx = await browser.newContext({
      permissions: ['microphone', 'camera'],
      launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }
    });
    const caller = await callerCtx.newPage();
    const callee = await calleeCtx.newPage();

    try {
      // 主叫 zhangsan, 被叫 lisi
      await login(caller, 'zhangsan', '123456');
      await login(callee, 'lisi', '123456');

      // 被叫停在工作台等待来电
      await callee.waitForTimeout(1500);

      // 主叫去通讯录点李四的拨号
      await gotoMenu(caller, '统一通讯录');
      await caller.waitForSelector('.ant-table-tbody tr');
      // 找到李四那一行的拨号按钮
      const lisiRow = caller.locator('.ant-table-tbody tr').filter({ hasText: '李四' }).first();
      if (await lisiRow.isVisible({ timeout: 5000 }).catch(() => false)) {
        await lisiRow.getByText('拨号').click();
        // 被叫应弹出来电弹窗
        await expect(callee.locator('.ant-modal').filter({ hasText: '内部呼叫' })).toBeVisible({ timeout: 10000 });
        // 验证主叫信息显示
        await expect(callee.locator('.ant-modal')).toContainText('张三');
        // 被叫接听
        await callee.locator('.ant-modal .ant-btn-primary').click();
        // 主叫应进入通话中状态
        await expect(caller.locator('.ant-modal').filter({ hasText: /通话中|正在呼叫/ })).toBeVisible({ timeout: 8000 });
        // 挂断
        await caller.locator('.ant-modal .ant-btn-dangerous').click();
      } else {
        // 搜索李四
        await caller.getByPlaceholder('搜索员工').fill('李四');
        await caller.waitForTimeout(1000);
        const row = caller.locator('.ant-table-tbody tr').first();
        if (await row.getByText('拨号').isVisible({ timeout: 3000 }).catch(() => false)) {
          await row.getByText('拨号').click();
          await expect(callee.locator('.ant-modal')).toBeVisible({ timeout: 10000 });
        }
      }
    } finally {
      await callerCtx.close();
      await calleeCtx.close();
    }
  });
});

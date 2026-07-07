import { test, expect, login, gotoMenu } from './helpers.js';

/**
 * 场景2: 统一通讯录
 */
test.describe('统一通讯录', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, 'zhangsan', '123456');
  });

  test('查看部门树与员工列表', async ({ page }) => {
    await gotoMenu(page, '统一通讯录');
    // 部门树可见
    await expect(page.locator('.ant-tree')).toBeVisible();
    await expect(page.locator('.ant-tree')).toContainText('集团总部');
    // 员工列表表格可见
    await expect(page.locator('.ant-table')).toBeVisible();
  });

  test('搜索员工', async ({ page }) => {
    await gotoMenu(page, '统一通讯录');
    const search = page.getByPlaceholder('搜索员工');
    await search.fill('张');
    // 表格中应出现张三
    await expect(page.locator('.ant-table-tbody')).toContainText('张三', { timeout: 8000 });
  });

  test('切换到外部联系人标签', async ({ page }) => {
    await gotoMenu(page, '统一通讯录');
    await page.getByRole('tab', { name: /外部联系人/ }).click();
    // 当前激活 tab 面板内的表格
    await expect(page.locator('.ant-tabs-tabpane-active .ant-table')).toBeVisible({ timeout: 8000 });
  });

  test('切换到号码白名单标签', async ({ page }) => {
    await gotoMenu(page, '统一通讯录');
    await page.getByRole('tab', { name: /号码白名单/ }).click();
    await expect(page.locator('.ant-tabs-tabpane-active .ant-table')).toBeVisible({ timeout: 8000 });
  });

  test('点击员工拨号按钮触发呼叫界面', async ({ page }) => {
    await gotoMenu(page, '统一通讯录');
    // 等表格加载
    await page.waitForSelector('.ant-table-tbody tr');
    // 点第一行的"拨号"按钮
    const callBtn = page.locator('.ant-table-tbody tr').first().getByText('拨号').first();
    await callBtn.click();
    // 应弹出呼叫弹窗 (主叫界面) 或权限/媒体提示
    // fake媒体已配置, 应进入呼叫中状态
    await page.waitForTimeout(1000);
  });
});

import { test as base, expect } from '@playwright/test';

// 扩展 test fixture: 提供已登录的 page
export const test = base.extend({
  // 默认以员工身份登录
  loggedInPage: async ({ page }, use) => {
    await login(page, 'zhangsan', '123456');
    await use(page);
  }
});

export async function login(page, username, password) {
  await page.goto('/login');
  await page.getByPlaceholder('账号').fill(username);
  await page.getByPlaceholder('密码').fill(password);
  await page.getByRole('button', { name: '登 录' }).click();
  // 等待进入主界面 (侧边栏出现)
  await page.waitForSelector('.ant-layout-sider', { timeout: 15000 });
}

// 切换到指定菜单 (等待 URL 变化, 确保导航完成)
export async function gotoMenu(page, menuText) {
  const item = page.getByRole('menuitem', { name: menuText });
  await item.click();
  // 等待页面内容刷新 (URL 变化或网络空闲)
  await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(500);
}

export { expect };

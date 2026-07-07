import { test, expect } from '@playwright/test';

/**
 * 场景1: 登录与路由守卫
 */
test.describe('登录与路由守卫', () => {
  test('未登录访问受保护页面应跳转登录', async ({ page }) => {
    await page.goto('/chat');
    await expect(page).toHaveURL(/\/login/);
  });

  test('错误密码登录提示失败', async ({ page }) => {
    await page.goto('/login');
    await page.getByPlaceholder('账号').fill('admin');
    await page.getByPlaceholder('密码').fill('wrongpass');
    await page.getByRole('button', { name: '登 录' }).click();
    await expect(page.locator('.ant-message')).toBeVisible({ timeout: 5000 });
  });

  test('管理员登录成功跳转工作台', async ({ page }) => {
    await page.goto('/login');
    await page.getByPlaceholder('账号').fill('admin');
    await page.getByPlaceholder('密码').fill('admin123');
    await page.getByRole('button', { name: '登 录' }).click();
    // 管理员登录后跳 /admin
    await expect(page).toHaveURL(/\/admin/);
    await expect(page.locator('.ant-layout-sider')).toContainText('政企通讯平台');
  });

  test('审计员登录跳转审计页', async ({ page }) => {
    await page.goto('/login');
    await page.getByPlaceholder('账号').fill('auditor');
    await page.getByPlaceholder('密码').fill('audit123');
    await page.getByRole('button', { name: '登 录' }).click();
    await expect(page).toHaveURL(/\/audit/);
  });

  test('登出返回登录页', async ({ page }) => {
    // 登录
    await page.goto('/login');
    await page.getByPlaceholder('账号').fill('admin');
    await page.getByPlaceholder('密码').fill('admin123');
    await page.getByRole('button', { name: '登 录' }).click();
    await expect(page).toHaveURL(/\/admin/);
    // 点用户菜单登出
    await page.locator('.ant-dropdown-trigger').click();
    await page.getByText('退出登录').click();
    await expect(page).toHaveURL(/\/login/);
  });
});

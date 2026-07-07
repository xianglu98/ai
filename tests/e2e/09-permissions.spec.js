import { test, expect, login } from './helpers.js';

/**
 * 场景9: 三权分立权限边界
 */
test.describe('三权分立权限', () => {
  test('普通员工菜单无审计/管理', async ({ page }) => {
    await login(page, 'zhangsan', '123456');
    await expect(page.locator('.ant-menu-item').filter({ hasText: '审计日志' })).toHaveCount(0);
    await expect(page.locator('.ant-menu-item').filter({ hasText: '系统管理' })).toHaveCount(0);
    // 直接访问被拒跳转
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/$/);
  });

  test('审计员菜单无系统管理', async ({ page }) => {
    await login(page, 'auditor', 'audit123');
    await expect(page.locator('.ant-menu-item').filter({ hasText: '系统管理' })).toHaveCount(0);
  });

  test('外协人员菜单受限', async ({ page }) => {
    await login(page, 'extworker', 'ext123');
    await expect(page.locator('.ant-menu-item').filter({ hasText: '审计日志' })).toHaveCount(0);
    await expect(page.locator('.ant-menu-item').filter({ hasText: '系统管理' })).toHaveCount(0);
  });

  test('管理员菜单含全部功能', async ({ page }) => {
    await login(page, 'admin', 'admin123');
    await expect(page.locator('.ant-menu-item').filter({ hasText: '审计日志' })).toHaveCount(1);
    await expect(page.locator('.ant-menu-item').filter({ hasText: '系统管理' })).toHaveCount(1);
  });
});

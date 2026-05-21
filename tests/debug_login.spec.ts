import { test, expect } from '@playwright/test';

test('Debug Lỗi Đăng Nhập Olympic (hs29)', async ({ page }) => {
  test.setTimeout(40000);
  
  console.log('Đang truy cập trang đăng nhập...');
  await page.goto('https://olympictuoitho.vn/user/login');
  await page.waitForTimeout(2000);
  
  console.log('Điền hs29 / 123...');
  await page.getByPlaceholder(/mã đăng nhập/i).fill('hs29').catch(() => page.fill('input[type="text"]', 'hs29'));
  await page.getByPlaceholder(/mật khẩu/i).fill('123').catch(() => page.fill('input[type="password"]', '123'));
  
  console.log('Bấm nút Đăng nhập...');
  await page.locator('button', { hasText: /Đăng nhập/i }).first().click();
  
  console.log('Chờ 10s để xem hệ thống tự động chuyển hướng đi đâu...');
  await page.waitForTimeout(10000);
  
  console.log('URL hiện tại là:', page.url());
  await page.screenshot({ path: 'tests/debug_login.png', fullPage: true });
  console.log('Đã chụp ảnh sau khi đăng nhập: tests/debug_login.png');
});

import { test, expect } from '@playwright/test';
import * as fs from 'fs';

test('Hack Mô phỏng - Phân tích dữ liệu V2', async ({ page }) => {
  test.setTimeout(180000);
  
  const apiLogs: any[] = [];

  page.on('response', async (response) => {
    const url = response.url();
    if (url.includes('json') || url.includes('/api/')) {
      try {
        const body = await response.json();
        apiLogs.push({ url, body });
      } catch (e) {}
    }
  });

  // 1. Đăng nhập với selector chuẩn
  await page.goto('https://test-staging.lotuslms.com/user/login');
  await page.waitForTimeout(5000);
  await page.screenshot({ path: 'tests/debug_login_page.png' });
  
  await page.locator('input[type="text"], input[name="username"], input[placeholder="Tên đăng nhập"]').first().fill('hai_staging');
  await page.locator('input[type="password"], input[name="password"]').first().fill('1');
  await page.click('button[type="submit"], button.btn-login, button:has-text("Đăng nhập")');
  await page.waitForTimeout(10000);

  // 2. Vào thẳng Course Dashboard
  await page.goto('https://test-staging.lotuslms.com/student/course/57280224/dashboard');
  await page.waitForTimeout(5000);
  await page.screenshot({ path: 'tests/debug_course_dash.png' });

  // 3. Vào Player
  await page.goto('https://test-staging.lotuslms.com/learn/course/learn/57280224/57276284-57276284/first/mo-phong.html');
  await page.waitForTimeout(8000);
  
  // 4. Bấm nút "Practice all 114 questions"
  console.log('Đang tìm nút bắt đầu...');
  const practiceBtn = page.locator('button, a, div, span').filter({ hasText: /Practice all/i }).first();
  if (await practiceBtn.isVisible()) {
      await practiceBtn.click();
  } else {
      await page.click('text="Practice all 114 questions"').catch(() => {});
  }

  // 5. Chờ và lấy data
  await page.waitForTimeout(30000);
  
  // Lưu log
  fs.writeFileSync('tests/hack_analysis_v2.json', JSON.stringify(apiLogs, null, 2));
});

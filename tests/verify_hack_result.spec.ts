import { test, expect } from '@playwright/test';

test('Kiểm tra Bằng chứng HACK Thành Công', async ({ page }) => {
  test.setTimeout(60000);
  
  console.log('1. Đang đăng nhập vào hệ thống bằng tài khoản hai_staging...');
  await page.goto('https://test-staging.lotuslms.com/user/login');
  await page.waitForSelector('input[placeholder="Enter your login name"]');
  await page.fill('input[placeholder="Enter your login name"]', 'hai_staging');
  await page.fill('input[placeholder="Enter your password"]', '1');
  await page.click('button:has-text("Login")');
  await page.waitForTimeout(5000);
  
  console.log('2. Truy cập vào EP Dashboard để xem Thời gian học...');
  await page.goto('https://test-staging.lotuslms.com/student/ep/57280210');
  
  // Đợi UI tải xong tiến độ
  await page.waitForTimeout(5000);
  
  // Chụp ảnh màn hình để làm bằng chứng
  await page.screenshot({ path: 'tests/proof_hack_dashboard.png', fullPage: true });
  console.log('📸 Đã chụp ảnh màn hình: tests/proof_hack_dashboard.png');

  console.log('3. Truy cập thẳng vào bài học Mô Phỏng để xem thời gian tích lũy...');
  await page.goto('https://test-staging.lotuslms.com/learn/course/learn/57280224/57276284-57276284/57276284-57276285-1/mo-phong.html');
  
  await page.waitForTimeout(5000);
  await page.screenshot({ path: 'tests/proof_hack_lesson.png', fullPage: true });
  console.log('📸 Đã chụp ảnh màn hình: tests/proof_hack_lesson.png');
  
  console.log('✅ Hoàn tất! Vui lòng mở các file ảnh vừa chụp để xem kết quả.');
});

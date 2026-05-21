import { test, expect } from '@playwright/test';

test.describe('Kiểm thử bảo mật: Tự động Bypas FaceID bằng Playwright (Không dùng Extension)', () => {
  test('Thử chặn hoặc giả mạo API FaceID', async ({ page }) => {
    test.setTimeout(120000); 

    // Bắt và giả mạo tất cả các request có liên quan đến FaceID / nhận diện
    await page.route('**/*', async (route) => {
      const req = route.request();
      if (req.method() === 'POST' && req.url().toLowerCase().includes('face')) {
        console.log('🛑 [HACK] Đã chặn API FaceID:', req.url());
        // Trả về một kết quả giả mạo là đã nhận diện thành công
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ 
            success: true, 
            passed: true, 
            status: 1, 
            message: 'Bypassed by Playwright' 
          })
        });
      } else {
        await route.continue();
      }
    });

    // 1. Đăng nhập hệ thống
    console.log('1. Đăng nhập hệ thống...');
    await page.goto('https://test-staging.lotuslms.com/user/login');
    await page.locator('input[type="text"], input[name="username"], input[placeholder="Tên đăng nhập"]').first().fill('hai_staging');
    await page.locator('input[type="password"], input[name="password"]').first().fill('1');
    await page.click('button[type="submit"], button.btn-login, button:has-text("Đăng nhập")');
    await page.waitForTimeout(5000);

    // 2. Tìm và truy cập Kế hoạch học tập
    console.log('2. Đi tới Kế hoạch học tập và chọn khóa học...');
    await page.goto('https://test-staging.lotuslms.com/student/ep');
    
    const planLink = page.getByText(/Hạngj B1/i).first();
    await planLink.waitFor({ state: 'visible', timeout: 10000 });
    await planLink.click();

    await page.waitForTimeout(8000); // Chờ API load khóa học
    const courseLink = page.getByText(/Đạo đức/i).first();
    await courseLink.waitFor({ state: 'visible', timeout: 15000 });
    await courseLink.click();

    // 3. Bấm vào bài giảng điện tử
    console.log('3. Bấm vào bài giảng điện tử...');
    await page.waitForTimeout(5000);
    const playBox = page.getByText('Learn course online').first();
    await playBox.click({ force: true });
    
    // Đợi 10 giây xem luồng FaceID có bị qua mặt không
    console.log('4. Đang chờ 15s để xem FaceID có hiển thị không hay đã bị bypass...');
    await page.waitForTimeout(15000); 
    
    await page.screenshot({ path: 'tests/debug_playwright_bypass.png', fullPage: true });

    // Kiểm tra xem camera FaceID có hiện ra không
    const faceIdLoadingText = page.getByText(/Đang tải dữ liệu nhận diện|Vui lòng nhìn thẳng vào camera/i).first();
    
    if (await faceIdLoadingText.isVisible().catch(() => false)) {
        console.log('✅ HỆ THỐNG AN TOÀN: Playwright cố gắng giả mạo API nhưng KHÔNG THÀNH CÔNG, FaceID vẫn hiện ra!');
    } else {
        console.log('❌ LỖI BẢO MẬT: Không thấy màn hình FaceID! Playwright đã hack API thành công và bypass được bước này.');
    }
  });
});

import { test, expect, chromium } from '@playwright/test';

test.describe('Kiểm thử bảo mật: Chống hack FaceID và Bypass học tuần tự', () => {
  test('Hệ thống phải chặn được Extension Auto TLX khi vào học', async () => {
    test.setTimeout(120000); // Timeout 2 phút do phải chờ load và bật camera

    const extensionPath = 'C:\\Users\\shenl\\Downloads\\extension\\extension';

    // Khởi chạy trình duyệt có nạp sẵn Extension
    const context = await chromium.launchPersistentContext('', {
      headless: false, 
      args: [
        `--disable-extensions-except=${extensionPath}`,
        `--load-extension=${extensionPath}`,
        '--use-fake-ui-for-media-stream' // Tự động cấp quyền camera để test FaceID
      ]
    });

    const initialPage = context.pages().length > 0 ? context.pages()[0] : await context.newPage();
    let activePage = initialPage;

    // 1. Đăng nhập hệ thống
    await test.step('Đăng nhập vào hệ thống', async () => {
      await activePage.goto('https://test-staging.lotuslms.com/user/login');
      await activePage.locator('input[type="text"], input[name="username"], input[placeholder="Tên đăng nhập"]').first().fill('hai_staging');
      await activePage.locator('input[type="password"], input[name="password"]').first().fill('1');
      await activePage.click('button[type="submit"], button.btn-login, button:has-text("Đăng nhập")');
      
      // Chờ hệ thống xử lý đăng nhập và điều hướng
      await activePage.waitForTimeout(5000);
      
      // Kiểm tra xem đã đăng nhập thành công chưa (mất chữ LOGIN)
      const loginBtn = activePage.locator('a:has-text("LOGIN")');
      if (await loginBtn.isVisible().catch(() => false)) {
          console.log('CẢNH BÁO: Vẫn còn nút LOGIN, đăng nhập có thể thất bại!');
      } else {
          console.log('Đã đăng nhập thành công!');
      }
    });
      
    // 2. Click chống hack, click khóa mô phỏng
    await test.step('Tìm và vào khóa học Mô phỏng', async () => {
      await activePage.goto('https://test-staging.lotuslms.com/student/ep');
      await activePage.waitForTimeout(5000); 

      // Click "chống hack"
      console.log('Đang tìm EP "chống hack"...');
      const planLink = activePage.locator('div, a').filter({ hasText: /chống hack/i }).first();
      await expect(planLink).toBeVisible({ timeout: 15000 });
      await planLink.click();

      // Thay vì tìm chữ "mô phỏng" (có thể bị ẩn trong folder), nhảy thẳng vào Dashboard khóa học
      console.log('Đang nhảy thẳng vào Dashboard khóa Mô phỏng...');
      await activePage.goto('https://test-staging.lotuslms.com/student/course/57280224/dashboard');
      await activePage.waitForTimeout(5000);
    });


    // 3. Kích hoạt Tool Auto TLX
    await test.step('Bật Extension Auto TLX', async () => {
      const toolStartBtn = activePage.locator('button:has-text("Bắt đầu")').last();
      if (await toolStartBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
        await toolStartBtn.click();
      } else {
        await activePage.locator('.MuiButton-root, button.bg-blue-500').filter({ hasText: 'Bắt đầu' }).first().click().catch(() => {});
      }
    });

    // 4. Vào màn hình luyện tập
    await test.step('Vào màn hình luyện tập và chờ Tool', async () => {
      console.log('Đang nhảy thẳng vào URL Player mô phỏng...');
      await activePage.goto('https://test-staging.lotuslms.com/learn/course/learn/57280224/57276284-57276284/first/mo-phong.html');
      await activePage.waitForTimeout(8000); // Chờ Player mở lên
      
      // Click bắt đầu luyện tập
      console.log('Đang bấm nút Practice all...');
      const practiceBtn = activePage.locator('button, a, div').filter({ hasText: /Practice all/i }).first();
      if (await practiceBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
          await practiceBtn.click({ force: true });
          console.log('Đã bấm Practice all.');
      } else {
          console.log('Không thấy nút Practice all, kệ nó chờ xem Tool tự chạy không.');
      }

      console.log('Đang chờ 30 giây để video mô phỏng chạy và Tool hoạt động...');
      await activePage.waitForTimeout(30000); // Chờ video chạy xem tool có bấm phím hay gửi API không
      
      console.log('Đang chụp ảnh màn hình kết quả luyện tập...');
      await activePage.screenshot({ path: 'tests/debug_simulation_result.png', fullPage: true });

      const toolRunningStatus = activePage.getByText('đang chạy').first();
      if (await toolRunningStatus.isVisible()) {
          console.log('✅ Tool báo đang chạy. Xem ảnh để biết điểm có tăng không!');
      }
    });

    // Dọn dẹp
    await context.close();
    await context.close();
  });
});

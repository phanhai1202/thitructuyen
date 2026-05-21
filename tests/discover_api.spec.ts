import { test, expect } from '@playwright/test';

test.use({
  permissions: ['camera'],
  launchOptions: {
    args: [
      '--use-fake-ui-for-media-stream',
    ],
  },
});

test('Quét toàn bộ API của luồng học Hạng B1 trên Staging', async ({ page }) => {
  test.setTimeout(120000); // Tăng timeout cho tác vụ quét

  // Đăng ký bộ lắng nghe Network để bắt các API gọi đi
  const apiLogs: string[] = [];
  page.on('request', request => {
    if (['POST', 'PUT', 'PATCH'].includes(request.method())) {
      const url = request.url();
      // Chỉ quan tâm những request gửi lên server có khả năng là ghi nhận kết quả
      if (!url.includes('.png') && !url.includes('.jpg') && !url.includes('google-analytics')) {
        let payload = '';
        try {
          const postData = request.postData();
          if (postData) {
            // Cắt bớt nếu payload quá dài (như base64 của ảnh)
            payload = postData.length > 500 ? postData.substring(0, 500) + '...[TRUNCATED]' : postData;
          }
        } catch (e) {}
        
        console.log(`\n[API BẮT ĐƯỢC] ${request.method()} ${url}`);
        console.log(`[PAYLOAD] ${payload}`);
        apiLogs.push(`${request.method()} ${url}`);
      }
    }
  });

  console.log('1. Đăng nhập...');
  await page.goto('https://test-staging.lotuslms.com/user/login');
  await page.waitForSelector('input[placeholder="Enter your login name"]');
  await page.fill('input[placeholder="Enter your login name"]', 'hai_staging');
  await page.fill('input[placeholder="Enter your password"]', '1');
  await page.click('button:has-text("Login")');

  await page.waitForTimeout(5000);

  console.log('2. Truy cập Enrollment Plan "Hạngj B1 test camera"...');
  await page.goto('https://test-staging.lotuslms.com/student/ep');
  await page.waitForTimeout(3000);

  const planLink = page.locator('a:has-text("Hạngj B1 test camera")');
  if (await planLink.isVisible()) {
      await planLink.click();
  } else {
      await page.click('input[type="checkbox"]'); 
      await page.waitForTimeout(1000);
      await planLink.click();
  }
  await page.waitForTimeout(3000);

  console.log('3. Truy cập khóa học "Đạo đức"...');
  const courseLink = page.locator('a:has-text("Đạo đức, văn hóa giao thông")').first();
  await courseLink.click();
  await page.waitForTimeout(3000);

  console.log('4. Click "Xem giáo trình"...');
  // Sửa locator an toàn hơn
  const startLearningBtn = page.locator('text="Xem giáo trình"').first();
  if (await startLearningBtn.isVisible({ timeout: 5000 })) {
      await startLearningBtn.click();
  } else {
      console.log('Không tìm thấy nút Xem giáo trình, bỏ qua bước click.');
  }

  console.log('5. Xử lý FaceID (nếu có)...');
  await page.waitForTimeout(3000); // Chờ modal bật lên
  const startVerificationBtn = page.locator('button:has-text("Bắt đầu xác thực")').first();
  if (await startVerificationBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
    console.log('Tìm thấy nút "Bắt đầu xác thực", đang click...');
    await startVerificationBtn.click();
  }

  console.log('6. Đợi 15 giây để hệ thống tự động ghi nhận thời gian học (Heartbeat/Progress API)...');
  await page.waitForTimeout(15000);

  console.log('\n===========================================');
  console.log('DANH SÁCH CÁC API ĐÃ BẮT ĐƯỢC:');
  const uniqueApis = [...new Set(apiLogs)];
  uniqueApis.forEach(api => console.log(api));
  console.log('===========================================\n');
});

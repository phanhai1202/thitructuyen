import { test, chromium } from '@playwright/test';

test('Kiểm tra chặn Hack Mô Phỏng', async () => {
  test.setTimeout(120000);

  const extensionPath = 'C:\\Users\\shenl\\Downloads\\extension\\extension';

  console.log('🚀 Đang khởi động trình duyệt và nạp Extension Auto TLX...');
  const context = await chromium.launchPersistentContext('', {
    headless: false,
    args: [
      `--disable-extensions-except=${extensionPath}`,
      `--load-extension=${extensionPath}`,
      '--use-fake-ui-for-media-stream'
    ]
  });

  const page = context.pages().length > 0 ? context.pages()[0] : await context.newPage();

  // Bắt log từ Extension để xem nó có hoạt động không
  page.on('console', msg => {
    if (msg.text().includes('[TLX')) {
      console.log(`[Extension Log]: ${msg.text()}`);
    }
  });

  console.log('--- Bắt đầu đăng nhập ---');
  await page.goto('https://test-staging.lotuslms.com/user/login');
  await page.waitForSelector('input[placeholder="Enter your login name"]');
  await page.fill('input[placeholder="Enter your login name"]', 'hai_staging');
  await page.fill('input[placeholder="Enter your password"]', '1');
  await page.click('button:has-text("Login")');
  await page.waitForTimeout(5000); 

  console.log('1. Đang đi tới Enrollment plan 57280210...');
  await page.goto('https://test-staging.lotuslms.com/student/ep/57280210');
  await page.waitForTimeout(5000);

  console.log('2. Tìm khóa mô phỏng dưới cùng...');
  // Tìm thẻ <a> có chứa chữ "mô phỏng" (không phân biệt hoa thường) và chọn cái cuối cùng
  const simCourse = page.locator('a', { hasText: /(mô phỏng|Mô phỏng|MÔ PHỎNG)/ }).last();
  
  if (await simCourse.isVisible()) {
    console.log('Đã tìm thấy khóa Mô phỏng!');
    await simCourse.click();
  } else {
    console.log('Không tìm thấy chữ "Mô phỏng", sẽ bấm vào khóa học cuối cùng trong danh sách.');
    const allLinks = page.locator('a[href*="/student/course/"]');
    if (await allLinks.count() > 0) {
       await allLinks.last().click();
    }
  }
  await page.waitForTimeout(5000);
  
  console.log('3. Đi vào phần học/thi...');
  // Thử bấm "Ôn luyện" nếu có
  const practiceTab = page.locator('text="Ôn luyện"');
  if (await practiceTab.isVisible()) {
      console.log('Đã thấy tab Ôn luyện, đang click...');
      await practiceTab.click();
      await page.waitForTimeout(3000);
      const startPracticeBtn = page.locator('button:has-text("Start practice"), button:has-text("Bắt đầu")').first();
      if(await startPracticeBtn.isVisible()) await startPracticeBtn.click();
  } else {
      console.log('Không có tab Ôn luyện, click Xem giáo trình...');
      const startBtn = page.locator('text="Xem giáo trình", text="Start"').first();
      if(await startBtn.isVisible()) await startBtn.click();
  }

  console.log('4. Đang trong màn hình làm bài, chờ 20 giây xem Tool có tự động xử lý hay bị chặn...');
  
  // Lắng nghe API xem tool có nộp bài hoặc bị chặn không
  let apiBlocked = false;
  page.on('response', async res => {
    const url = res.url();
    if (url.includes('save-take') || url.includes('get-question')) {
       console.log(`[Network] ${url} - Status: ${res.status()}`);
       if (res.status() >= 400) {
           apiBlocked = true;
           console.log(`=> PHÁT HIỆN HỆ THỐNG ĐÃ CHẶN REQUEST NÀY (HTTP ${res.status()})!`);
       }
    }
  });

  await page.waitForTimeout(20000);
  
  await page.screenshot({ path: 'tests/simulation_hack_result.png', fullPage: true });
  console.log('Đã chụp ảnh màn hình simulation_hack_result.png');
  
  if (apiBlocked) {
      console.log('✅ KẾT LUẬN: Hệ thống của bạn ĐÃ CHẶN THÀNH CÔNG Extension!');
  } else {
      console.log('⚠️ KẾT LUẬN: Chưa phát hiện hệ thống báo lỗi HTTP 400+, cần xem thêm ảnh chụp màn hình hoặc log console.');
  }

  await context.close();
});

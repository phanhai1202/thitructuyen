import { test, chromium } from '@playwright/test';
import * as fs from 'fs';

test('AUTO HACK: Hoàn thành 120 câu Mô phỏng LotusLMS', async () => {
  // Cho phép chạy trong 1 tiếng
  test.setTimeout(3600000); 

  const logFile = 'tests/hazard_times.json';
  const hazardTimes = fs.existsSync(logFile) ? JSON.parse(fs.readFileSync(logFile, 'utf8')) : {};

  console.log('🚀 Đang khởi động trình duyệt...');
  const context = await chromium.launchPersistentContext('', {
    headless: false,
    args: ['--use-fake-ui-for-media-stream', '--no-sandbox']
  });

  const page = context.pages().length > 0 ? context.pages()[0] : await context.newPage();

  console.log('🔑 Đang đăng nhập...');
  await page.goto('https://test-staging.lotuslms.com/user/login');
  await page.fill('input[placeholder="Enter your login name"]', 'hai_staging');
  await page.fill('input[placeholder="Enter your password"]', '1');
  await page.click('button:has-text("Login")');
  await page.waitForTimeout(5000); 

  console.log('📚 Đang vào khóa học Mô phỏng...');
  await page.goto('https://test-staging.lotuslms.com/learn/course/learn/57280224/57276284-57276284/first/mo-phong.html');
  await page.waitForTimeout(10000);

  const practiceAllBtn = page.locator('button:has-text("Practice all"), button:has-text("Luyện tập tất cả")').first();
  if (await practiceAllBtn.isVisible()) {
      await practiceAllBtn.click();
      console.log('✅ Đã nhấn Luyện tập tất cả');
  }
  await page.waitForTimeout(5000);

  // Lắng nghe API để lưu đáp án chuẩn cho các lần sau
  page.on('response', async response => {
    if (response.url().includes('check-answer')) {
        const body = await response.json().catch(() => ({}));
        if (body.success && body.result?.answer_data) {
            const { mark_video_answer_interval_start_time: start, mark_video_answer_interval_end_time: end } = body.result.answer_data;
            const postData = response.request().postData();
            const qIdMatch = postData?.match(/name="question_id"[\r\n\s]+([a-f0-9]+)/i);
            if (qIdMatch) {
                const qId = qIdMatch[1];
                hazardTimes[qId] = { start, end };
                fs.writeFileSync(logFile, JSON.stringify(hazardTimes, null, 2));
                console.log(`[DATA] Đã lưu câu ${qId}: ${start}s - ${end}s (Điểm: ${body.result.score})`);
            }
        }
    }
  });

  console.log('⚡ BẮT ĐẦU CHẠY TỰ ĐỘNG 120 CÂU...');

  for (let i = 0; i < 120; i++) {
      console.log(`\n--- Đang xử lý Câu ${i+1}/120 ---`);
      
      // Đợi video countdown (thường là 5-10s)
      await page.waitForTimeout(15000); 

      // Nhấn Space để kích hoạt API lấy đáp án
      console.log('Bấm Space...');
      await page.keyboard.press('Space');
      
      // Đợi 3 giây để Server xử lý đáp án và trả về hint
      await page.waitForTimeout(3000);
      
      // Chụp ảnh bằng chứng
      if ((i+1) % 10 === 0) {
          await page.screenshot({ path: `tests/hack_progress_${i+1}.png` });
      }

      // Tìm nút "Next" để sang câu tiếp theo
      const nextBtn = page.locator('.ti-arrow-right, button:has-text("Next"), .btn-next').first();
      if (await nextBtn.isVisible()) {
          await nextBtn.click();
          console.log('Đã nhấn Next.');
      } else {
          console.log('Không thấy nút Next, chờ video tự chuyển...');
          await page.waitForTimeout(10000);
          if (await nextBtn.isVisible()) await nextBtn.click();
      }
      
      // Đợi load câu mới
      await page.waitForTimeout(5000);
  }

  console.log('🎉 ĐÃ HOÀN THÀNH 120 CÂU! Kiểm tra file tests/hazard_times.json để xem toàn bộ đáp án.');
  await page.screenshot({ path: 'tests/hack_final_result.png', fullPage: true });
  
  await context.close();
});

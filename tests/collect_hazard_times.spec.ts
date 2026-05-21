import { test, chromium } from '@playwright/test';
import * as fs from 'fs';

test('Self-Hack: Collect All Hazard Times V4', async () => {
  test.setTimeout(1200000); // 20 minutes

  const logFile = 'tests/hazard_times.json';
  const hazardTimes = fs.existsSync(logFile) ? JSON.parse(fs.readFileSync(logFile, 'utf8')) : {};

  const context = await chromium.launchPersistentContext('', {
    headless: false,
    args: ['--use-fake-ui-for-media-stream']
  });

  const page = context.pages().length > 0 ? context.pages()[0] : await context.newPage();

  console.log('--- Đăng nhập ---');
  await page.goto('https://test-staging.lotuslms.com/user/login');
  await page.waitForSelector('input[placeholder="Enter your login name"]');
  await page.fill('input[placeholder="Enter your login name"]', 'hai_staging');
  await page.fill('input[placeholder="Enter your password"]', '1');
  await page.click('button:has-text("Login")');
  await page.waitForTimeout(5000); 

  console.log('--- Đi tới Simulation ---');
  await page.goto('https://test-staging.lotuslms.com/learn/course/learn/57280224/57276284-57276284/first/mo-phong.html');
  await page.waitForTimeout(10000);

  const practiceAllBtn = page.locator('button:has-text("Practice all"), button:has-text("Luyện tập tất cả")').first();
  if (await practiceAllBtn.isVisible()) {
      await practiceAllBtn.click();
      console.log('Đã click Practice all');
  }

  // Chờ video load và qua countdown
  console.log('Chờ 20s cho video khởi động...');
  await page.waitForTimeout(20000);

  page.on('response', async response => {
    const url = response.url();
    if (url.includes('check-answer')) {
        const body = await response.json().catch(() => ({}));
        if (body.success && body.result?.answer_data) {
            const { mark_video_answer_interval_start_time: start, mark_video_answer_interval_end_time: end } = body.result.answer_data;
            const postData = response.request().postData();
            const qIdMatch = postData?.match(/name="question_id"[\r\n\s]+([a-f0-9]+)/i);
            if (qIdMatch) {
                const qId = qIdMatch[1];
                hazardTimes[qId] = { start, end };
                fs.writeFileSync(logFile, JSON.stringify(hazardTimes, null, 2));
                console.log(`✅ ĐÃ LƯU: Question ${qId} -> ${start}s - ${end}s`);
            }
        }
    }
  });

  console.log('--- Bắt đầu thu thập dữ liệu (120 câu)... ---');
  
  for (let i = 0; i < 120; i++) {
      console.log(`[Câu ${i+1}] Đang lấy hint...`);
      await page.keyboard.press('Space');
      await page.waitForTimeout(5000); // Đợi API
      
      console.log('Chuyển sang câu tiếp theo...');
      const nextBtn = page.locator('.ti-arrow-right, button:has-text("Next"), .btn-next').first();
      if (await nextBtn.isVisible()) {
          await nextBtn.click();
      } else {
          // Nếu không thấy nút Next, có thể video chưa kết thúc, chờ thêm
          await page.waitForTimeout(10000);
          await nextBtn.click().catch(() => {});
      }
      
      // Chờ video mới load (countdown 10s)
      await page.waitForTimeout(12000);
  }

  await context.close();
});

import { test, chromium } from '@playwright/test';

test('Self-Hack: Double Tap Strategy', async () => {
  test.setTimeout(120000);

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

  console.log('--- Tìm và Click Practice all ---');
  const practiceAllBtn = page.locator('button:has-text("Practice all"), button:has-text("Luyện tập tất cả")').first();
  if (await practiceAllBtn.isVisible()) {
      await practiceAllBtn.click();
      console.log('Đã click Practice all');
  }

  await page.waitForTimeout(5000);

  console.log('--- Bắt đầu HACK ---');
  
  // Lắng nghe response để lấy thời gian đúng
  page.on('response', async response => {
    const url = response.url();
    if (url.includes('check-answer')) {
        const body = await response.json().catch(() => ({}));
        if (body.success && body.result && body.result.answer_data) {
            const start = body.result.answer_data.mark_video_answer_interval_start_time;
            const end = body.result.answer_data.mark_video_answer_interval_end_time;
            const score = body.result.score;
            console.log(`[HACK] Nhận được thời gian đúng: ${start}s - ${end}s. Điểm hiện tại: ${score}`);
            
            if (score < 5) {
                console.log(`[HACK] Đang thử "Double Tap" với thời gian hoàn hảo: ${start + 0.1}s...`);
                // Ở đây ta không thể dùng keyboard.press vì video đã trôi qua hoặc đã bị khóa.
                // Nhưng ta có thể thử dùng page.evaluate để gọi API một lần nữa nếu ta bắt được function!
            }
        }
    }
  });

  // Nhấn Space lần đầu để lấy "hint" từ backend
  console.log('Nhấn Space lần đầu để lấy hint...');
  await page.keyboard.press('Space');

  await page.waitForTimeout(15000);
  await context.close();
});

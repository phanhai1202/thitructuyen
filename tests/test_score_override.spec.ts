import { test, chromium } from '@playwright/test';

test('Test Double Submission for Score Override', async ({ request }) => {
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

  const practiceAllBtn = page.locator('button:has-text("Practice all"), button:has-text("Luyện tập tất cả")').first();
  if (await practiceAllBtn.isVisible()) {
      await practiceAllBtn.click();
      console.log('Đã click Practice all');
  }

  await page.waitForTimeout(20000);

  console.log('1. Nhấn Space lần 1 để lấy Hint...');
  await page.keyboard.press('Space');
  
  // Chờ API check-answer gửi đi và bắt payload
  const firstResponse = await page.waitForResponse(res => res.url().includes('check-answer'));
  const firstBody = await firstResponse.json();
  console.log(`Lần 1 - Score: ${firstBody.result.score}`);
  
  if (firstBody.result.answer_data) {
      const perfectTime = (firstBody.result.answer_data.mark_video_answer_interval_start_time + firstBody.result.answer_data.mark_video_answer_interval_end_time) / 2;
      console.log(`Thời gian hoàn hảo: ${perfectTime}s`);
      
      console.log('2. Đang thử "Hack" bằng cách gửi request thủ công qua API với thời gian hoàn hảo...');
      
      const cookies = await context.cookies();
      const cookieHeader = cookies.map(c => `${c.name}=${c.value}`).join('; ');
      
      const originalRequest = firstResponse.request();
      const postData = originalRequest.postData();
      
      // Thay đổi answer[0] thành perfectTime trong multipart body
      const hackedPostData = postData.replace(/(name="answer\[0\]"[\r\n\s]+)[0-9.]+/i, `$1${perfectTime}`);
      
      const res = await request.post(originalRequest.url(), {
          headers: {
              ...originalRequest.headers(),
              'Cookie': cookieHeader
          },
          data: hackedPostData
      });
      
      const hackedBody = await res.json();
      console.log('Kết quả Hack Lần 2:', hackedBody.success ? `Thành công! Điểm mới: ${hackedBody.result?.score}` : 'Thất bại');
  }

  await context.close();
});

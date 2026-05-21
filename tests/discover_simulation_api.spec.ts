import { test, chromium } from '@playwright/test';
import * as fs from 'fs';

test('Discover Simulation Submission API and Response', async () => {
  test.setTimeout(120000);

  const extensionPath = 'C:\\Users\\shenl\\Downloads\\extension\\extension';

  const context = await chromium.launchPersistentContext('', {
    headless: false,
    args: [
      `--disable-extensions-except=${extensionPath}`,
      `--load-extension=${extensionPath}`,
      '--use-fake-ui-for-media-stream'
    ]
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

  console.log('--- Bắt đầu bắt API và nhấn Space ---');
  const capturedResponses: any[] = [];
  
  page.on('response', async response => {
    const url = response.url();
    if (url.includes('check-answer')) {
        const body = await response.json().catch(() => ({}));
        capturedResponses.push({
            url: url,
            status: response.status(),
            body: body
        });
        console.log(`[Captured Response] ${url} - Score: ${body.result?.score}`);
    }
  });

  // Nhấn Space khi thấy hazard (hoặc spam Space)
  for (let i = 0; i < 10; i++) {
      console.log(`Nhấn Space lần ${i+1}...`);
      await page.keyboard.press('Space');
      await page.waitForTimeout(2000);
  }

  await page.waitForTimeout(10000);

  fs.writeFileSync('tests/simulation_api_responses.json', JSON.stringify(capturedResponses, null, 2));
  console.log('Đã lưu kết quả vào tests/simulation_api_responses.json');

  await context.close();
});

import { test, chromium } from '@playwright/test';
import * as fs from 'fs';

test('Discover Simulation with Screenshot', async () => {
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

  await page.waitForTimeout(5000);
  await page.screenshot({ path: 'tests/debug_sim_1.png' });

  console.log('--- Nhấn Space... ---');
  await page.click('body'); // Focus
  await page.keyboard.press('Space');
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'tests/debug_sim_2.png' });

  await page.waitForTimeout(5000);
  await page.screenshot({ path: 'tests/debug_sim_3.png' });

  await context.close();
});

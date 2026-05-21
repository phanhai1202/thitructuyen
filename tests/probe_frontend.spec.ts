import { test, chromium } from '@playwright/test';

test('Probe Frontend Simulation Logic', async () => {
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

  const globals = await page.evaluate(() => {
    return Object.keys(window).filter(k => k.toLowerCase().includes('player') || k.toLowerCase().includes('sim') || k.toLowerCase().includes('practice'));
  });
  console.log('Detected Globals:', globals);

  // Thử tìm các script tag để xem nó dùng thư viện gì
  const scripts = await page.evaluate(() => {
    return Array.from(document.scripts).map(s => s.src).filter(src => src.includes('lotus') || src.includes('sand'));
  });
  console.log('Relevant Scripts:', scripts);

  await context.close();
});

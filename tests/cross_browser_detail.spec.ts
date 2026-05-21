import { test, expect, Browser } from '@playwright/test';

/**
 * CROSS-BROWSER TIMEZONE DETAIL PAGE TEST
 * Target session: "Buổi test timezone" (ID: 57276467)
 * Expected VN time: 10:00 - 11:00 Wednesday 15/04/2026
 */

const SESSION_URL = 'https://test-beta.lotuslms.com/student/session/57276467';
const LOGIN_URL = 'https://test-beta.lotuslms.com/user/login';
const STUDENT = { username: '030098011577', password: '1' };

const TEST_TIMEZONES = [
  { id: 'Asia/Ho_Chi_Minh', label: 'VN (+7)',    expected: '12:00' },
  { id: 'Asia/Kolkata',     label: 'India (+5:30)', expected: '10:30' },
  { id: 'Asia/Kathmandu',   label: 'Nepal (+5:45)', expected: '10:45' },
  { id: 'America/New_York', label: 'NY (-4)',      expected: '01:00' },
  { id: 'Pacific/Honolulu', label: 'Hawaii (-10)', expected: '19:00' },
];

async function login(page) {
  await page.goto(LOGIN_URL);
  await page.locator('.ant-input').first().fill(STUDENT.username);
  await page.locator('.ant-input[type="password"], input[type="password"]').first().fill(STUDENT.password);
  await page.locator('button').filter({ hasText: /Login|Đăng nhập/i }).first().click();
  await page.waitForTimeout(2000);
}

test.describe('Verify Timezone Conversion on Session Detail Page (Cross-Browser)', () => {
  for (const tz of TEST_TIMEZONES) {
    test(`[${tz.label}] should display converted time ${tz.expected}`, async ({ browser }) => {
      const context = await browser.newContext({
        timezoneId: tz.id,
        viewport: { width: 1280, height: 720 },
      });
      const page = await context.newPage();
      
      await login(page);
      await page.goto(SESSION_URL);
      await page.waitForTimeout(3000); // Wait for JS to render time

      const pageContent = await page.innerText('body');
      console.log(`[${tz.label}] Page Content Excerpt: ${pageContent.substring(pageContent.indexOf('Session time'), pageContent.indexOf('Session time') + 100)}`);

      // Find the time string in the page
      const timeMatches = pageContent.match(/\d{1,2}:\d{2}\s*→\s*\d{1,2}:\d{2}/) || 
                          pageContent.match(/\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2}/) ||
                          pageContent.match(/\d{1,2}:\d{2}/g);
      
      console.log(`[${tz.label}] Found times: ${JSON.stringify(timeMatches)}`);
      
      const foundExpected = pageContent.includes(tz.expected);
      
      if (foundExpected) {
        console.log(`✅ SUCCESS: Found ${tz.expected} in ${tz.label}`);
      } else {
        console.log(`❌ FAILURE: Could not find ${tz.expected} in ${tz.label}`);
      }

      await page.screenshot({ path: `test-results/cb_detail_${tz.id.replace(/\//g, '_')}_${browser.browserType().name()}.png` });
      
      expect(foundExpected).toBe(true);
      await context.close();
    });
  }
});

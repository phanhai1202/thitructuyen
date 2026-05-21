import { test, expect } from '@playwright/test';

/**
 * TIME TRAVEL TEST
 * Quay ngược thời gian về ngày 15/04/2026 12:30 (lúc buổi học đang diễn ra)
 * Để xác nhận nút Join xuất hiện trên session đã kết thúc.
 */

const SESSION_URL = 'https://test-beta.lotuslms.com/student/session/57276486';
const LOGIN_URL = 'https://test-beta.lotuslms.com/user/login';
const STUDENT = { username: '030098011577', password: '1' };

// Mốc thời gian giả lập: 17/04/2026 11:30:00 (VN Time)
// (Session này diễn ra 11:15 - 12:00 hôm nay)
const MOCK_TIME_STRING = '2026-04-17T11:30:00+07:00';
const MOCK_NOW = new Date(MOCK_TIME_STRING).getTime(); 

test.describe('Time Travel Verification: Force Join Button appearance', () => {

test('Join button should appear when time is mocked to session hours', async ({ browser }) => {
  const browserName = browser.browserType().name();
  // 1. Tạo context với TIMEZONE VN
  const context = await browser.newContext({
      timezoneId: 'Asia/Ho_Chi_Minh',
      viewport: { width: 1280, height: 720 }
  });
  
  // 2. MOCK ĐỒNG HỒ TRÌNH DUYỆT (Init Script)
  await context.addInitScript(`{
    const mockedNow = ${MOCK_NOW};
    const RealDate = Date;
    window.Date = class extends RealDate {
      constructor(...args) {
        if (args.length === 0) return new RealDate(mockedNow);
        return new RealDate(...args);
      }
    };
    Date.now = () => mockedNow;
  }`);

  const page = await context.newPage();
  
  // 3. Login
  await page.goto(LOGIN_URL);
  await page.locator('.ant-input').first().fill(STUDENT.username);
  await page.locator('.ant-input[type="password"], input[type="password"]').first().fill(STUDENT.password);
  await page.locator('button').filter({ hasText: /Login|Đăng nhập/i }).first().click();
  await page.waitForTimeout(3000);

  // 4. Vào trang Dashboard kiểm tra Status
  await page.goto('https://test-beta.lotuslms.com/student/dashboard');
  await page.waitForTimeout(3000);
  
  const dashboardStatus = await page.evaluate(() => {
      const session = document.querySelector('.session-real');
      return session ? session.innerText : 'NOT_FOUND';
  });
  console.log(`[${browserName}] Dashboard Status: ${dashboardStatus.replace(/\n/g, ' ')}`);

  // 5. Vào trang Detail kiểm tra nút Join
  await page.goto(SESSION_URL);
  await page.waitForTimeout(4000);

  const joinBtnInfo = await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button, a.btn, a[class*="btn"]'));
      const joinBtn = btns.find(b => {
          const text = b.innerText.toLowerCase();
          return (text.includes('join') || text.includes('vào lớp') || text.includes('open zoom') || text.includes('zoom')) &&
                 (window.getComputedStyle(b).display !== 'none');
      });
      
      return joinBtn ? {
          text: joinBtn.innerText,
          visible: joinBtn.offsetHeight > 0,
          className: joinBtn.className
      } : null;
  });

  if (joinBtnInfo) {
      console.log(`[${browserName}] Join Button FOUND (Fake Time: 11:30). Clicking now...`);
      
      // Click và xem Server phản ứng thế nào
      const [popup] = await Promise.all([
          page.waitForEvent('popup', { timeout: 10000 }).catch(() => null),
          page.locator('button, a').filter({ hasText: /join|vào lớp|zoom|open/i }).first().click()
      ]);

      if (popup) {
          console.log(`[${browserName}] ⚠ WARNING: Server opened a popup/link! (URL: ${popup.url()})`);
          await popup.screenshot({ path: `test-results/join_result_popup_${browserName}.png` });
          await popup.close();
      } else {
          console.log(`[${browserName}] No popup opened. Checking for error messages on page...`);
          const bodyText = await page.innerText('body');
          if (bodyText.includes('chưa đến giờ') || bodyText.includes('not started') || bodyText.includes('lỗi')) {
              console.log(`[${browserName}] ✓ Security OK: Server blocked joining with error message.`);
          }
      }
  } else {
      console.log(`[${browserName}] Join Button NOT FOUND even with fake time. Logic might be server-driven!`);
  }
  
  await page.screenshot({ path: `test-results/time_travel_${browserName}.png`, fullPage: true });

  await context.close();
});
});

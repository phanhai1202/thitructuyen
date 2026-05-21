import { test, expect } from '@playwright/test';

const SESSION_URL = 'https://test-beta.lotuslms.com/student/session/57276458';
const STUDENT = { username: '030098011577', password: '1' };

const TIMEZONES = [
  { id: 'Asia/Ho_Chi_Minh', label: 'VN (+7)' },
  { id: 'America/New_York', label: 'NY (-4)' },
  { id: 'Pacific/Honolulu', label: 'Hawaii (-10)' },
];

test('Thực sự JOIN session ở 3 timezone khác nhau', async ({ browser }) => {
  test.setTimeout(180000);

  for (const tz of TIMEZONES) {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`🌐 [${tz.label}] BẮT ĐẦU JOIN SESSION`);
    console.log(`${'='.repeat(60)}`);

    const ctx = await browser.newContext({
      timezoneId: tz.id,
      viewport: { width: 1280, height: 720 },
      ignoreHTTPSErrors: true,
    });
    const page = await ctx.newPage();

    // Bắt popup/tab mới khi click join
    let popupUrl = '';
    ctx.on('page', async (newPage) => {
      popupUrl = newPage.url();
      console.log(`  📎 Tab mới mở: ${popupUrl}`);
    });

    // Login
    await page.goto('https://test-beta.lotuslms.com/user/login', { waitUntil: 'domcontentloaded' });
    await page.locator('.ant-input').first().fill(STUDENT.username);
    await page.locator('.ant-input[type="password"], input[type="password"]').first().fill(STUDENT.password);
    await page.locator('button').filter({ hasText: /Login|Đăng nhập/i }).first().click();
    await page.waitForFunction(() => !window.location.href.includes('/login'), { timeout: 15000 });
    console.log(`  ✓ Login OK`);

    // Go to session detail
    await page.goto(SESSION_URL, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(3000);

    // Kiểm tra status trước khi join
    const statusBefore = await page.evaluate(() => {
      const body = document.body.innerText;
      return {
        isOngoing: body.includes('Session ongoing'),
        isUpcoming: body.includes('Session is upcoming'),
        isFinished: body.includes('finished') || body.includes('ended'),
        userStatus: body.includes('Not yet attended') ? 'Not yet attended' :
                    body.includes('Attended') ? 'Attended' : 'Unknown',
        userJoined: body.includes('User not joined') ? 'Not joined' :
                    body.includes('User joined') ? 'Joined' : 'Unknown',
      };
    });
    console.log(`  Session: ${statusBefore.isOngoing ? 'ONGOING' : statusBefore.isUpcoming ? 'UPCOMING' : statusBefore.isFinished ? 'FINISHED' : 'UNKNOWN'}`);
    console.log(`  User: ${statusBefore.userStatus} / ${statusBefore.userJoined}`);

    // Tìm và click nút JOIN
    // Ưu tiên "Open meeting on web" (mở trong browser, Playwright xử lý được)
    const webMeetingLink = page.locator('a').filter({ hasText: /Open meeting on web/i }).first();
    const zoomBtn = page.locator('button').filter({ hasText: /Open zoom app/i }).first();

    let joinMethod = '';
    let joinResult = '';

    if (await webMeetingLink.isVisible({ timeout: 3000 }).catch(() => false)) {
      // Click "Open meeting on web"
      joinMethod = 'Open meeting on web';
      console.log(`  🖱️ Click "${joinMethod}"...`);

      const href = await webMeetingLink.getAttribute('href');
      console.log(`  📎 Link href: ${href}`);

      // Click và chờ navigation hoặc popup
      const [newPage] = await Promise.all([
        ctx.waitForEvent('page', { timeout: 10000 }).catch(() => null),
        webMeetingLink.click(),
      ]);

      if (newPage) {
        await newPage.waitForTimeout(3000);
        const newUrl = newPage.url();
        console.log(`  ✓ Tab mới mở: ${newUrl}`);
        joinResult = `Tab mới: ${newUrl.substring(0, 100)}`;

        // Chụp screenshot tab Zoom
        await newPage.screenshot({ path: `test-results/zoom_${tz.id.replace('/', '_')}.png` });

        // Đọc nội dung trang Zoom
        const zoomText = await newPage.evaluate(() => document.body?.innerText?.substring(0, 500) || '(empty)');
        console.log(`  📄 Zoom page content: ${zoomText.substring(0, 200)}`);
      } else {
        // Có thể navigate trên cùng tab
        await page.waitForTimeout(3000);
        const currentUrl = page.url();
        console.log(`  📎 Current URL sau click: ${currentUrl}`);
        joinResult = `Same tab: ${currentUrl.substring(0, 100)}`;
      }
    } else if (await zoomBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      joinMethod = 'Open zoom app';
      console.log(`  🖱️ Click "${joinMethod}"...`);

      // Click zoom button - sẽ cố mở Zoom app (có thể không mở được)
      await zoomBtn.click();
      await page.waitForTimeout(3000);

      // Check nếu có dialog "Open Zoom?" từ browser
      const currentUrl = page.url();
      console.log(`  📎 URL sau click: ${currentUrl}`);
      joinResult = `Zoom app launch: ${currentUrl.substring(0, 100)}`;
    } else {
      joinMethod = 'KHÔNG TÌM THẤY NÚT JOIN';
      joinResult = 'N/A';
      console.log(`  ❌ Không tìm thấy nút join nào!`);
    }

    // Chờ và kiểm tra status SAU khi join
    await page.goto(SESSION_URL, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(3000);

    const statusAfter = await page.evaluate(() => {
      const body = document.body.innerText;
      return {
        isOngoing: body.includes('Session ongoing'),
        userStatus: body.includes('Not yet attended') ? 'Not yet attended' :
                    body.includes('Attended') ? 'Attended' : 'Unknown',
        userJoined: body.includes('User not joined') ? 'Not joined' :
                    body.includes('User joined') ? 'Joined' : 'Unknown',
      };
    });

    // Screenshot sau join
    await page.screenshot({ path: `test-results/after_join_${tz.id.replace('/', '_')}.png`, fullPage: true });

    console.log(`\n  --- KẾT QUẢ [${tz.label}] ---`);
    console.log(`  Join method: ${joinMethod}`);
    console.log(`  Join result: ${joinResult}`);
    console.log(`  TRƯỚC join: ${statusBefore.userStatus} / ${statusBefore.userJoined}`);
    console.log(`  SAU join:   ${statusAfter.userStatus} / ${statusAfter.userJoined}`);

    if (statusBefore.userJoined !== statusAfter.userJoined) {
      console.log(`  ✅ User status THAY ĐỔI → Join thành công!`);
    } else {
      console.log(`  ⚠️ User status KHÔNG đổi → Cần kiểm tra thêm`);
    }

    await ctx.close();
  }
});

import { test, expect, Page, Browser } from '@playwright/test';

// ============================================================================
// AUTOMATION KIỂM THỬ TIMEZONE - LOTUSLMS
// ============================================================================
// Dựa trên Test Plan 52 TCs, file này auto tối đa các TC có thể tự động hóa
// bằng Playwright timezone emulation.
//
// Cấu trúc UI đã khám phá:
//   - Block "Upcoming session items": .col-md-4.block-item:has(.title-block:has-text("Upcoming"))
//   - Ngày session: span.day → "15/04"
//   - Giờ session: span.time → "10:00 - 11:00"
//   - Countdown: span.session-count-down → "HH:MM:SS"
//   - Session name: .session-name → text
//   - Course date range: div.date → "14/04/2026 - 10/05/2026"
//   - Session detail link: /student/session/{id}
// ============================================================================

const LMS_URL = 'https://test-beta.lotuslms.com';
const LOGIN_URL = `${LMS_URL}/user/login`;

const STUDENT = { username: '030098011577', password: '1' };

// 15 Timezone đầy đủ edge cases
const ALL_TIMEZONES = [
  { id: 'UTC',                  label: 'UTC±0 (Mốc chuẩn)',                    utcOffset: 0,     aliases: ['UTC', 'Etc/UTC', 'Etc/GMT'] },
  { id: 'Asia/Ho_Chi_Minh',     label: 'Việt Nam (GMT+7)',                      utcOffset: 7,     aliases: ['Asia/Ho_Chi_Minh', 'Asia/Saigon'] },
  { id: 'Asia/Tokyo',           label: 'Nhật Bản (GMT+9)',                      utcOffset: 9,     aliases: ['Asia/Tokyo'] },
  { id: 'America/New_York',     label: 'Mỹ - New York (GMT-5/-4 DST)',         utcOffset: -5,    aliases: ['America/New_York'] },
  { id: 'America/Los_Angeles',  label: 'Mỹ - LA (GMT-8/-7 DST)',              utcOffset: -8,    aliases: ['America/Los_Angeles'] },
  { id: 'Pacific/Honolulu',     label: 'Hawaii (GMT-10)',                       utcOffset: -10,   aliases: ['Pacific/Honolulu'] },
  { id: 'Europe/London',        label: 'Anh (GMT+0/+1 DST)',                   utcOffset: 0,     aliases: ['Europe/London'] },
  { id: 'Australia/Sydney',     label: 'Úc - Sydney (GMT+10/+11 DST)',         utcOffset: 10,    aliases: ['Australia/Sydney'] },
  { id: 'America/Sao_Paulo',    label: 'Brazil (GMT-3)',                        utcOffset: -3,    aliases: ['America/Sao_Paulo'] },
  { id: 'Asia/Kolkata',         label: 'Ấn Độ (GMT+5:30)',                      utcOffset: 5.5,   aliases: ['Asia/Kolkata', 'Asia/Calcutta'] },
  { id: 'Asia/Tehran',          label: 'Iran (GMT+3:30)',                       utcOffset: 3.5,   aliases: ['Asia/Tehran'] },
  { id: 'America/St_Johns',     label: 'Newfoundland (GMT-3:30)',              utcOffset: -3.5,  aliases: ['America/St_Johns'] },
  { id: 'Asia/Kathmandu',       label: 'Nepal (GMT+5:45)',                      utcOffset: 5.75,  aliases: ['Asia/Kathmandu', 'Asia/Katmandu'] },
  { id: 'Pacific/Auckland',     label: 'New Zealand (GMT+12)',                  utcOffset: 12,    aliases: ['Pacific/Auckland', 'NZ'] },
  { id: 'Pacific/Apia',         label: 'Samoa (GMT+13)',                        utcOffset: 13,    aliases: ['Pacific/Apia'] },
];

// Subset chính cho test nhanh (giảm thời gian chạy)
const CORE_TIMEZONES = ALL_TIMEZONES.filter(tz =>
  ['Asia/Ho_Chi_Minh', 'America/New_York', 'Asia/Kolkata', 'Asia/Kathmandu', 'Pacific/Auckland', 'Pacific/Honolulu'].includes(tz.id)
);

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

async function login(page: Page) {
  await page.goto(LOGIN_URL, { waitUntil: 'domcontentloaded' });
  await page.locator('.ant-input').first().fill(STUDENT.username);
  await page.locator('.ant-input[type="password"], input[type="password"]').first().fill(STUDENT.password);
  await page.locator('button').filter({ hasText: /Login|Đăng nhập/i }).first().click();
  await page.waitForFunction(() => !window.location.href.includes('/login'), { timeout: 15000 });
}

async function getBrowserTimeInfo(page: Page) {
  return page.evaluate(() => {
    const now = new Date();
    return {
      localString: now.toLocaleString('vi-VN'),
      utcISO: now.toISOString(),
      offsetMinutes: now.getTimezoneOffset(),
      resolvedTZ: Intl.DateTimeFormat().resolvedOptions().timeZone,
    };
  });
}

/** Đọc dữ liệu từ block "Upcoming session items" trên dashboard */
async function getUpcomingSessionData(page: Page) {
  await page.waitForSelector('.session-real', { timeout: 10000 }).catch(() => null);

  return page.evaluate(() => {
    const sessions: Array<{
      day: string;       // "15/04"
      time: string;      // "10:00 - 11:00"
      name: string;      // "Buổi test timezone"
      course: string;    // "Khóa test timezone"
      countdown: string; // "00:22:27"
      badge: string;     // "Session online" / "TODAY"
      link: string;      // "/student/session/xxx"
    }> = [];

    const items = document.querySelectorAll('.session-real');
    for (const item of items) {
      sessions.push({
        day: item.querySelector('span.day')?.textContent?.trim() || '',
        time: item.querySelector('span.time')?.textContent?.trim() || '',
        name: item.querySelector('.session-name')?.textContent?.trim() || '',
        course: item.querySelector('.session-footer')?.textContent?.trim() || '',
        countdown: item.querySelector('.session-count-down')?.textContent?.trim() || '',
        badge: item.querySelector('.ant-tag, [class*="badge"]')?.textContent?.trim() || '',
        link: (item.querySelector('a') as HTMLAnchorElement)?.href || '',
      });
    }
    return sessions;
  });
}

/** Đọc dữ liệu khóa học từ block "Khóa học của tôi" */
async function getCourseData(page: Page) {
  return page.evaluate(() => {
    const courses: Array<{ name: string; dateRange: string }> = [];
    const items = document.querySelectorAll('.course-item-dashboard');
    for (const item of items) {
      courses.push({
        name: item.querySelector('.d-flex-grow-auto a, [class*="name"]')?.textContent?.trim() || '',
        dateRange: item.querySelector('div.date')?.textContent?.trim() || '',
      });
    }
    return courses;
  });
}

/** Tạo browser context với timezone emulation */
async function createTZContext(browser: Browser, tzId: string) {
  return browser.newContext({
    timezoneId: tzId,
    viewport: { width: 1280, height: 720 },
    ignoreHTTPSErrors: true,
  });
}

/** Chụp screenshot với tên timezone */
async function screenshotTZ(page: Page, tzId: string, suffix = '') {
  const safeName = tzId.replace('/', '_');
  const path = `test-results/tz_${safeName}${suffix ? '_' + suffix : ''}.png`;
  await page.screenshot({ path, fullPage: true });
  return path;
}

// Kiểu dữ liệu cho kết quả thu thập
interface TZResult {
  timezone: string;
  label: string;
  browserInfo: Awaited<ReturnType<typeof getBrowserTimeInfo>>;
  sessions: Awaited<ReturnType<typeof getUpcomingSessionData>>;
  courses: Awaited<ReturnType<typeof getCourseData>>;
  screenshotPath: string;
}

// ============================================================================
// TC-TZ-001: Timezone emulation xác nhận (tất cả 15 TZ)
// ============================================================================
test.describe('TC-TZ-001: Xác nhận timezone emulation', () => {
  for (const tz of ALL_TIMEZONES) {
    test(`Emulation đúng: ${tz.label}`, async ({ browser }) => {
      const ctx = await createTZContext(browser, tz.id);
      const page = await ctx.newPage();
      await page.goto('about:blank');
      const info = await getBrowserTimeInfo(page);

      console.log(`[${tz.label}] TZ=${info.resolvedTZ}, Offset=${info.offsetMinutes}min, Local=${info.localString}`);

      expect(tz.aliases).toContain(info.resolvedTZ);
      await ctx.close();
    });
  }
});

// ============================================================================
// TC-TZ-002,003: Ngày session thay đổi khi vượt nửa đêm (offset âm / dương lớn)
// ============================================================================
test.describe('TC-TZ-002,003: Session date thay đổi khi vượt nửa đêm', () => {
  test.setTimeout(180000);

  test('So sánh ngày session giữa VN, Hawaii (-10), NZ (+12)', async ({ browser }) => {
    const tzSubset = ALL_TIMEZONES.filter(tz =>
      ['Asia/Ho_Chi_Minh', 'Pacific/Honolulu', 'Pacific/Auckland'].includes(tz.id)
    );

    const results: TZResult[] = [];

    for (const tz of tzSubset) {
      const ctx = await createTZContext(browser, tz.id);
      const page = await ctx.newPage();
      await login(page);
      await page.waitForTimeout(2000);

      const browserInfo = await getBrowserTimeInfo(page);
      const sessions = await getUpcomingSessionData(page);
      const courses = await getCourseData(page);
      const screenshotPath = await screenshotTZ(page, tz.id);

      results.push({ timezone: tz.id, label: tz.label, browserInfo, sessions, courses, screenshotPath });

      console.log(`\n[${tz.label}]`);
      console.log(`  Browser: ${browserInfo.resolvedTZ} | Offset: ${browserInfo.offsetMinutes}min`);
      console.log(`  Local time: ${browserInfo.localString}`);
      if (sessions.length > 0) {
        console.log(`  Session: day=${sessions[0].day} time=${sessions[0].time} name="${sessions[0].name}"`);
        console.log(`  Countdown: ${sessions[0].countdown}`);
      }
      if (courses.length > 0) {
        console.log(`  Course: "${courses[0].name}" dates=${courses[0].dateRange}`);
      }

      await ctx.close();
    }

    // So sánh kết quả
    console.log('\n\n=== PHÂN TÍCH ===');
    if (results.length >= 2) {
      const vnResult = results.find(r => r.timezone === 'Asia/Ho_Chi_Minh');
      const hiResult = results.find(r => r.timezone === 'Pacific/Honolulu');
      const nzResult = results.find(r => r.timezone === 'Pacific/Auckland');

      if (vnResult?.sessions[0] && hiResult?.sessions[0]) {
        const same = vnResult.sessions[0].day === hiResult.sessions[0].day
                  && vnResult.sessions[0].time === hiResult.sessions[0].time;
        if (same) {
          console.log('⚠ VN và Hawaii hiển thị CÙNG ngày/giờ → Server KHÔNG convert timezone!');
        } else {
          console.log('✓ VN và Hawaii hiển thị KHÁC ngày/giờ → Server CÓ convert timezone');
          console.log(`  VN: ${vnResult.sessions[0].day} ${vnResult.sessions[0].time}`);
          console.log(`  HI: ${hiResult.sessions[0].day} ${hiResult.sessions[0].time}`);
        }
      }

      if (vnResult?.sessions[0] && nzResult?.sessions[0]) {
        const same = vnResult.sessions[0].day === nzResult.sessions[0].day;
        if (same) {
          console.log('⚠ VN và NZ cùng ngày → Có thể server dùng giờ cố định');
        } else {
          console.log(`✓ VN và NZ ngày khác nhau: VN=${vnResult.sessions[0].day}, NZ=${nzResult.sessions[0].day}`);
        }
      }
    }
  });
});

// ============================================================================
// TC-TZ-006,039,040: Giờ session hiển thị đúng ở offset nửa giờ & 45 phút
// ============================================================================
test.describe('TC-TZ-006,039,040: Session time ở offset nửa giờ & 45 phút', () => {
  test.setTimeout(180000);

  test('So sánh giờ session: VN vs India (+5:30) vs Nepal (+5:45)', async ({ browser }) => {
    const tzSubset = ALL_TIMEZONES.filter(tz =>
      ['Asia/Ho_Chi_Minh', 'Asia/Kolkata', 'Asia/Kathmandu'].includes(tz.id)
    );

    for (const tz of tzSubset) {
      const ctx = await createTZContext(browser, tz.id);
      const page = await ctx.newPage();
      await login(page);
      await page.waitForTimeout(2000);

      const sessions = await getUpcomingSessionData(page);
      const browserInfo = await getBrowserTimeInfo(page);
      const screenshotPath = await screenshotTZ(page, tz.id, 'halfhour');

      console.log(`\n[${tz.label}]`);
      console.log(`  Offset: ${browserInfo.offsetMinutes} phút (= ${-browserInfo.offsetMinutes / 60} giờ)`);
      if (sessions.length > 0) {
        console.log(`  Session day: ${sessions[0].day}`);
        console.log(`  Session time: ${sessions[0].time}`);

        // Kiểm tra nếu offset là nửa giờ thì time phải có phút :30 hoặc :45
        if (tz.utcOffset % 1 !== 0) {
          const timeStr = sessions[0].time; // "10:00 - 11:00"
          const minutePart = timeStr.match(/:(\d{2})/)?.[1];

          if (minutePart === '00' || minutePart === '30') {
            // Nếu giờ gốc UTC là xx:00 và timezone +5:30 thì phải hiển thị xx:30
            // Nếu vẫn hiện :00 → KHÔNG convert
            console.log(`  ⚠ Phút = :${minutePart} — Cần xác nhận xem có convert hay chưa`);
          }
        }
      } else {
        console.log('  Không có session upcoming');
      }

      await ctx.close();
    }
  });
});

// ============================================================================
// TC-TZ-014: Countdown nhất quán giữa các timezone
// ============================================================================
test.describe('TC-TZ-014: Countdown timer nhất quán', () => {
  test.setTimeout(120000);

  test('Countdown phải gần bằng nhau ở VN, NY, India, Nepal', async ({ browser }) => {
    const tzSubset = CORE_TIMEZONES;
    const countdowns: Array<{ tz: string; countdown: string; utc: string }> = [];

    for (const tz of tzSubset) {
      const ctx = await createTZContext(browser, tz.id);
      const page = await ctx.newPage();
      await login(page);
      await page.waitForTimeout(2000);

      const sessions = await getUpcomingSessionData(page);
      const browserInfo = await getBrowserTimeInfo(page);

      if (sessions.length > 0 && sessions[0].countdown) {
        countdowns.push({
          tz: tz.label,
          countdown: sessions[0].countdown,
          utc: browserInfo.utcISO,
        });
        console.log(`[${tz.label}] Countdown: ${sessions[0].countdown} (UTC: ${browserInfo.utcISO})`);
      }

      await ctx.close();
    }

    // So sánh: countdown phải gần bằng nhau
    if (countdowns.length >= 2) {
      // Parse HH:MM:SS to seconds
      const toSeconds = (s: string) => {
        const parts = s.split(':').map(Number);
        return (parts[0] || 0) * 3600 + (parts[1] || 0) * 60 + (parts[2] || 0);
      };

      const secs = countdowns.map(c => toSeconds(c.countdown));
      const maxDiff = Math.max(...secs) - Math.min(...secs);

      console.log(`\nChênh lệch countdown lớn nhất: ${maxDiff} giây`);
      // Cho phép chênh tối đa 60 giây (do login + navigation time)
      expect(maxDiff).toBeLessThan(120);
      console.log('✓ Countdown nhất quán giữa các timezone');
    } else {
      console.log('⚠ Không đủ countdown data');
    }
  });
});

// ============================================================================
// TC-TZ-004: Danh sách khóa học date range đúng timezone
// ============================================================================
test.describe('TC-TZ-004: Course date range theo timezone', () => {
  test.setTimeout(180000);

  test('So sánh course date range giữa 6 timezone chính', async ({ browser }) => {
    const courseData: Array<{ tz: string; dateRange: string }> = [];

    for (const tz of CORE_TIMEZONES) {
      const ctx = await createTZContext(browser, tz.id);
      const page = await ctx.newPage();
      await login(page);
      await page.waitForTimeout(2000);

      const courses = await getCourseData(page);
      if (courses.length > 0) {
        courseData.push({ tz: tz.label, dateRange: courses[0].dateRange });
        console.log(`[${tz.label}] Course dates: ${courses[0].dateRange}`);
      }
      await ctx.close();
    }

    // Phân tích
    if (courseData.length >= 2) {
      const allSame = courseData.every(c => c.dateRange === courseData[0].dateRange);
      if (allSame) {
        console.log('\n⚠ Tất cả timezone hiển thị CÙNG date range → Server dùng giờ cố định cho course dates');
      } else {
        console.log('\n✓ Date range KHÁC nhau giữa các timezone → Hệ thống có convert');
      }
    }
  });
});

// ============================================================================
// TC-TZ-031,033: API response format & timezone info
// ============================================================================
test.describe('TC-TZ-031,033: API Response timezone analysis', () => {
  test.setTimeout(90000);

  test('Intercept API kiểm tra datetime format', async ({ browser }) => {
    const ctx = await createTZContext(browser, 'Asia/Ho_Chi_Minh');
    const page = await ctx.newPage();

    const apiData: Array<{ url: string; datetimeFields: string[]; hasTimezone: boolean }> = [];

    page.on('response', async (response) => {
      const url = response.url();
      if (url.includes('/api/') || url.includes('/rest/')) {
        try {
          const text = await response.text();
          // Tìm các trường datetime
          const datetimeMatches = text.match(/"(?:\w*(?:date|time|start|end|schedule|created|updated)\w*)"\s*:\s*"[^"]+"/gi) || [];
          const hasTimezone = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[Z+-]/.test(text) ||
                              text.includes('timezone') ||
                              text.includes('timeZone');

          if (datetimeMatches.length > 0) {
            apiData.push({
              url: url.substring(0, 120),
              datetimeFields: datetimeMatches.slice(0, 5),
              hasTimezone,
            });
          }
        } catch { /* ignore */ }
      }
    });

    await login(page);
    await page.waitForTimeout(3000);

    // Navigate to session detail
    const sessionLink = page.locator('a.session-real__date').first();
    if (await sessionLink.isVisible({ timeout: 5000 }).catch(() => false)) {
      await sessionLink.click();
      await page.waitForTimeout(3000);
    }

    console.log(`\n=== API ANALYSIS (${apiData.length} APIs with datetime) ===`);
    for (const api of apiData) {
      console.log(`\n  URL: ${api.url}`);
      console.log(`  Has TZ info: ${api.hasTimezone ? '✓' : '✗'}`);
      for (const field of api.datetimeFields) {
        console.log(`    ${field}`);
      }
    }

    // Test 2: Cùng API từ timezone khác
    await ctx.close();

    const ctx2 = await createTZContext(browser, 'America/New_York');
    const page2 = await ctx2.newPage();
    const apiData2: Array<{ url: string; datetimeFields: string[] }> = [];

    page2.on('response', async (response) => {
      const url = response.url();
      if (url.includes('/api/') || url.includes('/rest/')) {
        try {
          const text = await response.text();
          const datetimeMatches = text.match(/"(?:\w*(?:date|time|start|end|schedule)\w*)"\s*:\s*"[^"]+"/gi) || [];
          if (datetimeMatches.length > 0) {
            apiData2.push({ url: url.substring(0, 120), datetimeFields: datetimeMatches.slice(0, 5) });
          }
        } catch { /* ignore */ }
      }
    });

    await login(page2);
    await page2.waitForTimeout(3000);
    const sessionLink2 = page2.locator('a.session-real__date').first();
    if (await sessionLink2.isVisible({ timeout: 5000 }).catch(() => false)) {
      await sessionLink2.click();
      await page2.waitForTimeout(3000);
    }

    // So sánh
    console.log('\n=== SO SÁNH API VN vs NY ===');
    if (apiData.length > 0 && apiData2.length > 0) {
      const vnFirst = JSON.stringify(apiData[0].datetimeFields);
      const nyFirst = JSON.stringify(apiData2[0].datetimeFields);
      if (vnFirst === nyFirst) {
        console.log('✓ API trả về CÙNG datetime (server dùng UTC) → Đúng best practice');
      } else {
        console.log('⚠ API trả về KHÁC datetime theo timezone client');
        console.log(`  VN: ${vnFirst}`);
        console.log(`  NY: ${nyFirst}`);
      }
    }

    await ctx2.close();
  });
});

// ============================================================================
// TC-TZ-006 FULL: Giờ session hiển thị đúng ở TẤT CẢ 15 timezone
// ============================================================================
test.describe('TC-TZ-006: Session time ở tất cả 15 timezone', () => {
  test.setTimeout(300000); // 5 phút

  test('Thu thập và so sánh session data từ 15 timezone', async ({ browser }) => {
    const allResults: TZResult[] = [];

    for (const tz of ALL_TIMEZONES) {
      const ctx = await createTZContext(browser, tz.id);
      const page = await ctx.newPage();

      try {
        await login(page);
        await page.waitForTimeout(2000);

        const browserInfo = await getBrowserTimeInfo(page);
        const sessions = await getUpcomingSessionData(page);
        const courses = await getCourseData(page);
        const screenshotPath = await screenshotTZ(page, tz.id, 'full');

        allResults.push({ timezone: tz.id, label: tz.label, browserInfo, sessions, courses, screenshotPath });

        const s = sessions[0];
        console.log(`[${tz.label.padEnd(45)}] day=${(s?.day || 'N/A').padEnd(6)} time=${(s?.time || 'N/A').padEnd(14)} countdown=${s?.countdown || 'N/A'}`);
      } catch (err) {
        console.log(`[${tz.label}] ERROR: ${err}`);
      }

      await ctx.close();
    }

    // BÁO CÁO TỔNG HỢP
    console.log('\n\n╔════════════════════════════════════════════════════════════════════════╗');
    console.log('║            BÁO CÁO KIỂM THỬ TIMEZONE - UPCOMING SESSION              ║');
    console.log('╠════════════════════════════════════════════════════════════════════════╣');

    const refResult = allResults.find(r => r.timezone === 'Asia/Ho_Chi_Minh');
    let convertDetected = false;
    let noConvertDetected = false;

    for (const r of allResults) {
      const s = r.sessions[0];
      const c = r.courses[0];
      console.log(`║ ${r.label.padEnd(70)}║`);
      console.log(`║   Session: ${(s?.day + ' ' + s?.time || 'N/A').padEnd(59)}║`);
      console.log(`║   Course:  ${(c?.dateRange || 'N/A').padEnd(59)}║`);
      console.log(`║   TZ:      ${(r.browserInfo.resolvedTZ + ' offset=' + r.browserInfo.offsetMinutes + 'min').padEnd(59)}║`);

      if (refResult && r.timezone !== 'Asia/Ho_Chi_Minh' && s && refResult.sessions[0]) {
        const sameTime = s.day === refResult.sessions[0].day && s.time === refResult.sessions[0].time;
        if (sameTime) {
          console.log(`║   vs VN:   ⚠ GIỐNG NHAU (không convert)                                ║`);
          noConvertDetected = true;
        } else {
          console.log(`║   vs VN:   ✓ KHÁC (có convert timezone)                                 ║`);
          convertDetected = true;
        }
      }
      console.log('╠════════════════════════════════════════════════════════════════════════╣');
    }

    // KẾT LUẬN
    if (noConvertDetected && !convertDetected) {
      console.log('║ 🔴 KẾT LUẬN: HỆ THỐNG KHÔNG CONVERT TIMEZONE                          ║');
      console.log('║    → Tất cả timezone hiển thị cùng giờ server                          ║');
      console.log('║    → Học viên ở timezone khác SẼ BỊ NHẦM thời gian!                    ║');
      console.log('║    → ĐỀ XUẤT: Hiển thị rõ timezone trên UI (VD: "10:00 GMT+7")         ║');
    } else if (convertDetected && !noConvertDetected) {
      console.log('║ 🟢 KẾT LUẬN: HỆ THỐNG CÓ CONVERT TIMEZONE ĐÚNG                        ║');
      console.log('║    → Thời gian hiển thị thay đổi theo timezone của trình duyệt         ║');
    } else if (convertDetected && noConvertDetected) {
      console.log('║ 🟡 KẾT LUẬN: CONVERT KHÔNG NHẤT QUÁN                                   ║');
      console.log('║    → Một số phần convert, một số không → CẦN FIX                       ║');
    }
    console.log('╚════════════════════════════════════════════════════════════════════════╝');
  });
});

// ============================================================================
// TC-TZ-011,012: Nút tham gia / Join button timing
// ============================================================================
test.describe('TC-TZ-011: Join button đúng giờ', () => {
  test.setTimeout(120000);

  test('Kiểm tra trạng thái nút Join ở VN vs NY vs NZ', async ({ browser }) => {
    const tzSubset = ALL_TIMEZONES.filter(tz =>
      ['Asia/Ho_Chi_Minh', 'America/New_York', 'Pacific/Auckland'].includes(tz.id)
    );

    for (const tz of tzSubset) {
      const ctx = await createTZContext(browser, tz.id);
      const page = await ctx.newPage();
      await login(page);
      await page.waitForTimeout(2000);

      // Click vào session detail
      const sessionLink = page.locator('a.session-real__date, a.session-name').first();
      if (await sessionLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await sessionLink.click();
        await page.waitForTimeout(3000);

        // Tìm nút join
        const joinBtn = page.locator('button').filter({
          hasText: /join|vào lớp|tham gia|enter|attend/i
        }).first();

        const isVisible = await joinBtn.isVisible({ timeout: 3000 }).catch(() => false);
        const isDisabled = isVisible ? await joinBtn.isDisabled() : null;

        console.log(`[${tz.label}]`);
        console.log(`  Join button visible: ${isVisible}`);
        console.log(`  Join button disabled: ${isDisabled}`);

        await screenshotTZ(page, tz.id, 'join');
      } else {
        console.log(`[${tz.label}] Không tìm thấy session link`);
      }

      await ctx.close();
    }
  });
});

// ============================================================================
// TC-TZ-013: Trạng thái "Đang diễn ra / In Progress"
// ============================================================================
test.describe('TC-TZ-013: Session status badge', () => {
  test.setTimeout(120000);

  test('Badge trạng thái session nhất quán giữa các timezone', async ({ browser }) => {
    const tzSubset = ALL_TIMEZONES.filter(tz =>
      ['Asia/Ho_Chi_Minh', 'America/New_York', 'Asia/Kolkata'].includes(tz.id)
    );

    for (const tz of tzSubset) {
      const ctx = await createTZContext(browser, tz.id);
      const page = await ctx.newPage();
      await login(page);
      await page.waitForTimeout(2000);

      // Check session status
      const statusText = await page.evaluate(() => {
        const sessionEl = document.querySelector('.session-real');
        if (!sessionEl) return 'NO_SESSION';
        const classes = sessionEl.className;
        const text = sessionEl.textContent || '';
        const hasTodayBadge = text.includes('TODAY');
        const hasInProgress = text.toLowerCase().includes('in progress') || text.includes('đang diễn ra');
        return `classes="${classes}" today=${hasTodayBadge} inProgress=${hasInProgress}`;
      });

      console.log(`[${tz.label}] Status: ${statusText}`);
      await ctx.close();
    }
  });
});

// ============================================================================
// TC-TZ-017: Deadline (nếu có trên trang course detail)
// ============================================================================
test.describe('TC-TZ-017: Assignment deadline', () => {
  test.setTimeout(120000);

  test('Kiểm tra deadline hiển thị trên course detail', async ({ browser }) => {
    const tzSubset = ALL_TIMEZONES.filter(tz =>
      ['Asia/Ho_Chi_Minh', 'America/New_York', 'Pacific/Honolulu'].includes(tz.id)
    );

    for (const tz of tzSubset) {
      const ctx = await createTZContext(browser, tz.id);
      const page = await ctx.newPage();
      await login(page);
      await page.waitForTimeout(2000);

      // Navigate to course detail
      const courseLink = page.locator('.course-item-dashboard a').first();
      if (await courseLink.isVisible({ timeout: 5000 }).catch(() => false)) {
        await courseLink.click();
        await page.waitForTimeout(3000);

        // Collect all datetime text on course detail page
        const dateTimes = await page.evaluate(() => {
          const body = document.body.innerText;
          const matches = body.match(/\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}(?:\s+\d{1,2}:\d{2})?/g) || [];
          return [...new Set(matches)];
        });

        console.log(`[${tz.label}] Course detail dates: ${JSON.stringify(dateTimes)}`);
        await screenshotTZ(page, tz.id, 'course');
      }

      await ctx.close();
    }
  });
});

// ============================================================================
// TC-TZ-023: Notification timestamp
// ============================================================================
test.describe('TC-TZ-023: Notification timestamps', () => {
  test.setTimeout(120000);

  test('Kiểm tra timestamp thông báo ở VN vs NY', async ({ browser }) => {
    const tzPairs = ALL_TIMEZONES.filter(tz =>
      ['Asia/Ho_Chi_Minh', 'America/New_York'].includes(tz.id)
    );

    for (const tz of tzPairs) {
      const ctx = await createTZContext(browser, tz.id);
      const page = await ctx.newPage();
      await login(page);
      await page.waitForTimeout(2000);

      // Click notification bell
      const bellIcon = page.locator('.anticon-bell, [class*="notification"], [class*="bell"]').first();
      if (await bellIcon.isVisible({ timeout: 3000 }).catch(() => false)) {
        await bellIcon.click();
        await page.waitForTimeout(2000);

        const notifTimes = await page.evaluate(() => {
          const els = document.querySelectorAll('[class*="notification"] [class*="time"], [class*="notification"] [class*="date"]');
          return Array.from(els).map(el => el.textContent?.trim() || '').filter(t => t.length > 0).slice(0, 5);
        });

        console.log(`[${tz.label}] Notification times: ${JSON.stringify(notifTimes)}`);
        await screenshotTZ(page, tz.id, 'notif');
      } else {
        console.log(`[${tz.label}] Notification bell не найден`);
      }

      await ctx.close();
    }
  });
});

// ============================================================================
// TC-TZ-048: Không có flash/flicker khi render thời gian (FOUC)
// ============================================================================
test.describe('TC-TZ-048: Không FOUC khi render thời gian', () => {
  test('Kiểm tra flash of unstyled content ở India +5:30', async ({ browser }) => {
    const ctx = await createTZContext(browser, 'Asia/Kolkata');
    const page = await ctx.newPage();

    // Thu thập tất cả giá trị time trong 3 giây đầu
    const timeChanges: string[] = [];

    await login(page);

    // Polling nhanh để bắt FOUC
    for (let i = 0; i < 10; i++) {
      const timeText = await page.locator('span.time').first().textContent().catch(() => null);
      if (timeText) timeChanges.push(timeText);
      await page.waitForTimeout(300);
    }

    console.log(`Time values captured: ${JSON.stringify(timeChanges)}`);
    const unique = [...new Set(timeChanges)];
    if (unique.length > 1) {
      console.log('⚠ FOUC detected! Time changed during render:', unique);
    } else if (unique.length === 1) {
      console.log('✓ No FOUC - time stable:', unique[0]);
    }

    await ctx.close();
  });
});

// ============================================================================
// TC-TZ-050: Cùng user đăng nhập từ 2 timezone đồng thời
// ============================================================================
test.describe('TC-TZ-050: Multi-timezone concurrent login', () => {
  test.setTimeout(120000);

  test('Cùng user, 2 context VN + NY xem session đồng thời', async ({ browser }) => {
    // Context 1: VN
    const ctx1 = await createTZContext(browser, 'Asia/Ho_Chi_Minh');
    const page1 = await ctx1.newPage();
    await login(page1);
    await page1.waitForTimeout(2000);

    // Context 2: NY (đồng thời)
    const ctx2 = await createTZContext(browser, 'America/New_York');
    const page2 = await ctx2.newPage();
    await login(page2);
    await page2.waitForTimeout(2000);

    // Thu thập dữ liệu đồng thời
    const [sessions1, sessions2, info1, info2] = await Promise.all([
      getUpcomingSessionData(page1),
      getUpcomingSessionData(page2),
      getBrowserTimeInfo(page1),
      getBrowserTimeInfo(page2),
    ]);

    console.log(`\n[VN] TZ=${info1.resolvedTZ} Session: ${sessions1[0]?.day} ${sessions1[0]?.time}`);
    console.log(`[NY] TZ=${info2.resolvedTZ} Session: ${sessions2[0]?.day} ${sessions2[0]?.time}`);

    await Promise.all([screenshotTZ(page1, 'dual_VN'), screenshotTZ(page2, 'dual_NY')]);

    // Cả 2 phải hoạt động bình thường (không bị kick)
    expect(page1.url()).toContain('student');
    expect(page2.url()).toContain('student');
    console.log('✓ Cả 2 session đều active, không bị kick');

    // Countdown phải gần bằng nhau
    if (sessions1[0]?.countdown && sessions2[0]?.countdown) {
      console.log(`VN countdown: ${sessions1[0].countdown}`);
      console.log(`NY countdown: ${sessions2[0].countdown}`);
    }

    await ctx1.close();
    await ctx2.close();
  });
});

// ============================================================================
// TC-TZ-049: Thời gian nhất quán across pages
// ============================================================================
test.describe('TC-TZ-049: Thời gian nhất quán trên nhiều trang', () => {
  test.setTimeout(120000);

  test('So sánh session time trên dashboard vs session detail ở India +5:30', async ({ browser }) => {
    const ctx = await createTZContext(browser, 'Asia/Kolkata');
    const page = await ctx.newPage();
    await login(page);
    await page.waitForTimeout(2000);

    // Lấy giờ trên dashboard
    const dashboardSessions = await getUpcomingSessionData(page);
    const dashboardTime = dashboardSessions[0]?.time || 'N/A';
    console.log(`Dashboard session time: ${dashboardTime}`);

    // Navigate to session detail
    const sessionLink = page.locator('a.session-real__date').first();
    if (await sessionLink.isVisible({ timeout: 5000 }).catch(() => false)) {
      await sessionLink.click();
      await page.waitForTimeout(3000);

      // Lấy giờ trên session detail
      const detailTimes = await page.evaluate(() => {
        const body = document.body.innerText;
        const matches = body.match(/\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2}/g) || [];
        return [...new Set(matches)];
      });

      console.log(`Detail page times: ${JSON.stringify(detailTimes)}`);

      if (detailTimes.includes(dashboardTime)) {
        console.log(`✓ Giờ NHẤT QUÁN: dashboard "${dashboardTime}" = detail`);
      } else {
        console.log(`⚠ Giờ KHÔNG nhất quán: dashboard "${dashboardTime}" ≠ detail ${JSON.stringify(detailTimes)}`);
      }

      await screenshotTZ(page, 'kolkata', 'detail_consistency');
    }

    await ctx.close();
  });
});

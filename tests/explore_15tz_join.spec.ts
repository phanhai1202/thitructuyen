import { test } from '@playwright/test';

const SESSION_URL = 'https://test-beta.lotuslms.com/student/session/57276467';
const CREDS = { user: '030098011577', pass: '1' };

test('Investigate Japan (+9) — Tại sao không có nút Join?', async ({ browser }) => {
  test.setTimeout(120000);

  // ======= VN context (baseline) =======
  console.log('=== BASELINE: VN (+7) ===');
  const vnCtx = await browser.newContext({
    timezoneId: 'Asia/Ho_Chi_Minh',
    viewport: { width: 1280, height: 900 },
    ignoreHTTPSErrors: true,
  });
  const vnPage = await vnCtx.newPage();

  await vnPage.goto('https://test-beta.lotuslms.com/user/login', { waitUntil: 'domcontentloaded' });
  await vnPage.locator('.ant-input').first().fill(CREDS.user);
  await vnPage.locator('.ant-input[type="password"], input[type="password"]').first().fill(CREDS.pass);
  await vnPage.locator('button').filter({ hasText: /Login|Đăng nhập/i }).first().click();
  await vnPage.waitForFunction(() => !window.location.href.includes('/login'), { timeout: 15000 });

  await vnPage.goto(SESSION_URL, { waitUntil: 'domcontentloaded' });
  await vnPage.waitForTimeout(3000);

  // Collect VN page full HTML of session status area
  const vnData = await vnPage.evaluate(() => {
    const body = document.body.innerText;
    // Find all buttons, links, and interactive elements
    const allBtns = Array.from(document.querySelectorAll('button, a.btn, a[class*="btn"], [role="button"]')).map(el => ({
      tag: el.tagName,
      text: (el as HTMLElement).innerText?.trim().substring(0, 100) || '',
      class: el.className?.toString().substring(0, 100) || '',
      href: (el as HTMLAnchorElement).href || '',
      display: window.getComputedStyle(el).display,
      visibility: window.getComputedStyle(el).visibility,
      disabled: (el as HTMLButtonElement).disabled,
    }));

    // Get the session status section HTML
    const statusRows = Array.from(document.querySelectorAll('td, th, tr')).map(el => {
      const text = (el as HTMLElement).innerText?.trim() || '';
      if (text.includes('status') || text.includes('Status') || text.includes('zoom') || text.includes('Zoom') ||
          text.includes('meeting') || text.includes('Open') || text.includes('recording') || text.includes('ongoing')) {
        return { tag: el.tagName, text: text.substring(0, 200), html: (el as HTMLElement).innerHTML?.substring(0, 500) };
      }
      return null;
    }).filter(Boolean);

    return {
      fullText: body.substring(0, 3000),
      buttons: allBtns,
      statusRows,
      hasZoomText: body.includes('Open zoom app'),
      hasWebText: body.includes('Open meeting on web'),
      isOngoing: body.includes('Session ongoing'),
    };
  });

  console.log(`VN — Ongoing: ${vnData.isOngoing}, HasZoom: ${vnData.hasZoomText}, HasWeb: ${vnData.hasWebText}`);
  console.log(`VN — Buttons found: ${vnData.buttons.length}`);
  for (const btn of vnData.buttons) {
    console.log(`  [${btn.tag}] "${btn.text}" class="${btn.class}" display=${btn.display} disabled=${btn.disabled}`);
  }
  console.log(`\nVN — Status rows:`);
  for (const row of vnData.statusRows) {
    if (row) console.log(`  [${row.tag}] ${row.text.substring(0, 100)}`);
    if (row?.html) console.log(`    HTML: ${row.html.substring(0, 300)}`);
  }

  await vnPage.screenshot({ path: 'test-results/investigate_VN.png', fullPage: true });

  // ======= Japan context =======
  console.log('\n\n=== INVESTIGATE: Japan (+9) ===');
  const jpCtx = await browser.newContext({
    timezoneId: 'Asia/Tokyo',
    viewport: { width: 1280, height: 900 },
    ignoreHTTPSErrors: true,
  });
  const jpPage = await jpCtx.newPage();

  // Intercept API responses to compare
  const jpApiResponses: Array<{url: string; body: string}> = [];
  jpPage.on('response', async (resp) => {
    const url = resp.url();
    if (url.includes('session') && !url.includes('.js') && !url.includes('.css')) {
      try {
        const text = await resp.text();
        if (text.length < 20000) {
          jpApiResponses.push({ url: url.substring(0, 150), body: text.substring(0, 2000) });
        }
      } catch {}
    }
  });

  await jpPage.goto('https://test-beta.lotuslms.com/user/login', { waitUntil: 'domcontentloaded' });
  await jpPage.locator('.ant-input').first().fill(CREDS.user);
  await jpPage.locator('.ant-input[type="password"], input[type="password"]').first().fill(CREDS.pass);
  await jpPage.locator('button').filter({ hasText: /Login|Đăng nhập/i }).first().click();
  await jpPage.waitForFunction(() => !window.location.href.includes('/login'), { timeout: 15000 });

  await jpPage.goto(SESSION_URL, { waitUntil: 'domcontentloaded' });
  await jpPage.waitForTimeout(3000);

  const jpData = await jpPage.evaluate(() => {
    const body = document.body.innerText;
    const allBtns = Array.from(document.querySelectorAll('button, a.btn, a[class*="btn"], [role="button"]')).map(el => ({
      tag: el.tagName,
      text: (el as HTMLElement).innerText?.trim().substring(0, 100) || '',
      class: el.className?.toString().substring(0, 100) || '',
      href: (el as HTMLAnchorElement).href || '',
      display: window.getComputedStyle(el).display,
      visibility: window.getComputedStyle(el).visibility,
      disabled: (el as HTMLButtonElement).disabled,
    }));

    const statusRows = Array.from(document.querySelectorAll('td, th, tr')).map(el => {
      const text = (el as HTMLElement).innerText?.trim() || '';
      if (text.includes('status') || text.includes('Status') || text.includes('zoom') || text.includes('Zoom') ||
          text.includes('meeting') || text.includes('Open') || text.includes('recording') || text.includes('ongoing') ||
          text.includes('online') || text.includes('Session')) {
        return { tag: el.tagName, text: text.substring(0, 200), html: (el as HTMLElement).innerHTML?.substring(0, 500) };
      }
      return null;
    }).filter(Boolean);

    // Check for hidden elements containing zoom/meeting
    const hiddenZoom = Array.from(document.querySelectorAll('*')).filter(el => {
      const text = (el as HTMLElement).innerText || '';
      const html = (el as HTMLElement).innerHTML || '';
      return (text.includes('zoom') || text.includes('Zoom') || html.includes('zoom') || html.includes('meeting')) &&
             ((el as HTMLElement).offsetHeight === 0 || window.getComputedStyle(el).display === 'none');
    }).map(el => ({
      tag: el.tagName,
      class: el.className?.toString().substring(0, 80),
      text: (el as HTMLElement).innerText?.substring(0, 100),
    }));

    return {
      fullText: body.substring(0, 3000),
      buttons: allBtns,
      statusRows,
      hiddenZoom,
      hasZoomText: body.includes('Open zoom app'),
      hasWebText: body.includes('Open meeting on web'),
      isOngoing: body.includes('Session ongoing'),
      isUpcoming: body.includes('Session is upcoming'),
      sessionType: body.includes('Session video conference') ? 'video conference' :
                   body.includes('Session online') ? 'online' : 'unknown',
    };
  });

  console.log(`JP — Ongoing: ${jpData.isOngoing}, Upcoming: ${jpData.isUpcoming}`);
  console.log(`JP — HasZoom: ${jpData.hasZoomText}, HasWeb: ${jpData.hasWebText}`);
  console.log(`JP — Session type: ${jpData.sessionType}`);
  console.log(`JP — Buttons found: ${jpData.buttons.length}`);
  for (const btn of jpData.buttons) {
    console.log(`  [${btn.tag}] "${btn.text}" class="${btn.class}" display=${btn.display} disabled=${btn.disabled}`);
  }
  console.log(`\nJP — Status rows:`);
  for (const row of jpData.statusRows) {
    if (row) console.log(`  [${row.tag}] ${row.text.substring(0, 150)}`);
    if (row?.html) console.log(`    HTML: ${row.html.substring(0, 400)}`);
  }
  console.log(`\nJP — Hidden zoom elements: ${jpData.hiddenZoom.length}`);
  for (const h of jpData.hiddenZoom) {
    console.log(`  [${h.tag}] class="${h.class}" text="${h.text}"`);
  }

  // Compare full text differences
  console.log('\n\n=== TEXT DIFF (VN vs JP) ===');
  const vnLines = vnData.fullText.split('\n').filter(l => l.trim());
  const jpLines = jpData.fullText.split('\n').filter(l => l.trim());

  // Find lines in VN but not in JP
  const onlyVN = vnLines.filter(l => !jpLines.includes(l) && (l.includes('zoom') || l.includes('Zoom') || l.includes('Open') || l.includes('meeting') || l.includes('session') || l.includes('Session') || l.includes('ongoing') || l.includes('online')));
  const onlyJP = jpLines.filter(l => !vnLines.includes(l) && (l.includes('zoom') || l.includes('Zoom') || l.includes('Open') || l.includes('meeting') || l.includes('session') || l.includes('Session') || l.includes('ongoing') || l.includes('online')));

  console.log('Only in VN:');
  onlyVN.forEach(l => console.log(`  + ${l}`));
  console.log('Only in JP:');
  onlyJP.forEach(l => console.log(`  - ${l}`));

  // Print API responses
  console.log(`\n\n=== JP API RESPONSES: ${jpApiResponses.length} ===`);
  for (const api of jpApiResponses.slice(0, 5)) {
    console.log(`  URL: ${api.url}`);
    // Look for zoom/meeting related data
    if (api.body.includes('zoom') || api.body.includes('meeting') || api.body.includes('conference')) {
      const idx = api.body.indexOf('zoom');
      const idx2 = api.body.indexOf('meeting');
      const idx3 = api.body.indexOf('conference');
      const startIdx = Math.min(...[idx, idx2, idx3].filter(i => i >= 0));
      console.log(`  Zoom data: ...${api.body.substring(Math.max(0, startIdx - 50), startIdx + 200)}...`);
    }
  }

  await jpPage.screenshot({ path: 'test-results/investigate_JP.png', fullPage: true });

  // Compare screenshots
  console.log('\n\n=== SCREENSHOTS SAVED ===');
  console.log('  VN: test-results/investigate_VN.png');
  console.log('  JP: test-results/investigate_JP.png');

  await vnCtx.close();
  await jpCtx.close();
});

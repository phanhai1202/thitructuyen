/**
 * Script khám phá Student Dashboard - Upcoming Sessions
 * Chạy: npx playwright test scratch/explore_dashboard.ts --project=chromium --reporter=list
 */
import { test, expect } from '@playwright/test';

test('Khám phá Student Dashboard - Upcoming Sessions', async ({ page }) => {
  test.setTimeout(60000);

  // 1. Login
  await page.goto('https://test-beta.lotuslms.com/user/login', { waitUntil: 'domcontentloaded' });
  await page.locator('.ant-input').first().fill('030098011577');
  await page.locator('.ant-input[type="password"], input[type="password"]').first().fill('1');
  await page.locator('button').filter({ hasText: /Login|Đăng nhập/i }).first().click();
  await page.waitForFunction(() => !window.location.href.includes('/login'), { timeout: 15000 });
  console.log('✓ Login OK, URL:', page.url());

  // 2. Wait for dashboard to load
  await page.waitForTimeout(3000);
  
  // 3. Screenshot dashboard
  await page.screenshot({ path: 'test-results/dashboard_full.png', fullPage: true });
  console.log('✓ Screenshot saved: test-results/dashboard_full.png');

  // 4. Find "upcoming session" block
  const pageText = await page.evaluate(() => document.body.innerText);
  
  // Search for session-related keywords
  const keywords = ['upcoming', 'session', 'buổi học', 'lịch', 'schedule', 'live', 'trực tuyến', 'sắp tới'];
  console.log('\n=== TÌM KIẾM KEYWORDS TRÊN DASHBOARD ===');
  for (const kw of keywords) {
    if (pageText.toLowerCase().includes(kw.toLowerCase())) {
      console.log(`  ✓ Tìm thấy: "${kw}"`);
    } else {
      console.log(`  ✗ Không tìm thấy: "${kw}"`);
    }
  }

  // 5. Tìm tất cả elements chứa thời gian
  const timeElements = await page.evaluate(() => {
    const results: Array<{tag: string, class: string, text: string, selector: string}> = [];
    const allEls = document.querySelectorAll('*');
    for (const el of allEls) {
      const text = (el as HTMLElement).innerText?.trim() || '';
      // Tìm elements có chứa pattern thời gian
      if (text.length > 3 && text.length < 200 && /\d{1,2}[:\/-]\d{1,2}/.test(text)) {
        const tag = el.tagName.toLowerCase();
        const cls = el.className?.toString().substring(0, 80) || '';
        const id = el.id || '';
        results.push({
          tag,
          class: cls,
          text: text.substring(0, 150),
          selector: id ? `#${id}` : (cls ? `${tag}.${cls.split(' ')[0]}` : tag),
        });
      }
    }
    // Loại bỏ trùng lặp
    const seen = new Set();
    return results.filter(r => {
      const key = r.text;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).slice(0, 30);
  });

  console.log(`\n=== ${timeElements.length} ELEMENTS CÓ THỜI GIAN ===`);
  for (const el of timeElements) {
    console.log(`  [${el.tag}] class="${el.class}"`);
    console.log(`    text: "${el.text}"`);
    console.log(`    selector: ${el.selector}`);
    console.log('');
  }

  // 6. Tìm các card/block trên dashboard
  const blocks = await page.evaluate(() => {
    const results: Array<{class: string, text: string, childCount: number}> = [];
    // Tìm Ant Design cards, sections
    const cards = document.querySelectorAll('.ant-card, .ant-card-body, [class*="block"], [class*="session"], [class*="upcoming"], [class*="schedule"], [class*="dashboard"]');
    for (const card of cards) {
      const text = (card as HTMLElement).innerText?.trim() || '';
      if (text.length > 10 && text.length < 500) {
        results.push({
          class: card.className?.toString().substring(0, 100) || '',
          text: text.substring(0, 300),
          childCount: card.children.length,
        });
      }
    }
    return results.slice(0, 20);
  });

  console.log(`\n=== ${blocks.length} DASHBOARD BLOCKS ===`);
  for (let i = 0; i < blocks.length; i++) {
    console.log(`\n  Block ${i + 1}: class="${blocks[i].class}" (${blocks[i].childCount} children)`);
    console.log(`    text: "${blocks[i].text}"`);
  }

  // 7. Tìm link hoặc menu "Upcoming session"
  const links = await page.evaluate(() => {
    const results: Array<{tag: string, text: string, href: string}> = [];
    const anchors = document.querySelectorAll('a, button, .ant-menu-item, [class*="menu"], [class*="nav"]');
    for (const a of anchors) {
      const text = (a as HTMLElement).innerText?.trim() || '';
      if (text.length > 2 && text.length < 100) {
        results.push({
          tag: a.tagName.toLowerCase(),
          text,
          href: (a as HTMLAnchorElement).href || '',
        });
      }
    }
    const seen = new Set();
    return results.filter(r => {
      if (seen.has(r.text)) return false;
      seen.add(r.text);
      return true;
    }).slice(0, 30);
  });

  console.log(`\n=== ${links.length} MENU/LINKS ===`);
  for (const link of links) {
    console.log(`  [${link.tag}] "${link.text}" → ${link.href}`);
  }

  // 8. Collect all datetime-like text on the page
  const allDateTimes = await page.evaluate(() => {
    const body = document.body.innerText;
    const patterns = [
      /\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}\s+\d{1,2}:\d{2}/g,
      /\d{4}-\d{2}-\d{2}\s+\d{1,2}:\d{2}/g,
      /\d{1,2}:\d{2}\s+\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}/g,
      /\d{1,2}:\d{2}\s*(?:AM|PM|am|pm)/g,
      /\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2}/g, // time range
    ];
    const allMatches: string[] = [];
    for (const pattern of patterns) {
      const matches = body.match(pattern);
      if (matches) allMatches.push(...matches);
    }
    return [...new Set(allMatches)];
  });

  console.log(`\n=== DATETIME TEXT TRÊN TRANG ===`);
  for (const dt of allDateTimes) {
    console.log(`  "${dt}"`);
  }

  // 9. Get current browser time
  const browserTime = await page.evaluate(() => ({
    localTime: new Date().toLocaleString('vi-VN'),
    utc: new Date().toISOString(),
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    offset: new Date().getTimezoneOffset(),
  }));
  console.log(`\n=== BROWSER TIME ===`);
  console.log(`  Local: ${browserTime.localTime}`);
  console.log(`  UTC: ${browserTime.utc}`);
  console.log(`  Timezone: ${browserTime.timezone}`);
  console.log(`  Offset: ${browserTime.offset} phút`);
});

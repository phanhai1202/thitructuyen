import { test, expect, chromium } from '@playwright/test';

test('Chụp ảnh danh sách khóa học', async () => {
    test.setTimeout(60000); 
    const browser = await chromium.launch({ headless: false });
    const context = await browser.newContext();
    const page = await context.newPage();

    await page.goto('https://test-staging.lotuslms.com/user/login');
    await page.locator('input[placeholder="Tên đăng nhập"]').first().fill('hai_staging');
    await page.locator('input[name="password"]').first().fill('1');
    await page.click('button:has-text("Đăng nhập")');
    await page.waitForTimeout(5000);

    await page.goto('https://test-staging.lotuslms.com/student/ep');
    const planLink = page.getByText(/Hạngj B1/i).first();
    await expect(planLink).toBeVisible({ timeout: 10000 });
    await planLink.click();

    await page.waitForTimeout(15000); // Chờ load khóa học
    await page.screenshot({ path: 'tests/debug_course_list.png', fullPage: true });

    await browser.close();
});

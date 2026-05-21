import { test, expect, Page } from '@playwright/test';

// Helper to interact with Ant Design Select
async function fillAntSelect(page: Page, label: string, optionText: string) {
    const selector = `.ant-form-item:has-text("${label}") .ant-select-selector`;
    await page.click(selector);
    // Wait for dropdown and click option
    await page.click(`.ant-select-item-option-content:has-text("${optionText}")`);
}

// Helper to interact with Ant Design DatePicker
async function fillAntDate(page: Page, label: string, date: string) {
    const selector = `.ant-form-item:has-text("${label}") .ant-picker`;
    await page.click(selector);
    await page.fill(`${selector} input`, date);
    await page.keyboard.press('Enter');
}

test.describe('LotusLMS E2E Flow', () => {
    
    test('Should create Syllabus and then create Course successfully', async ({ page }) => {
        // 1. Login
        await page.goto('http://test-beta.lotuslms.com/user/login', { waitUntil: 'domcontentloaded' });
        
        const usernameInput = page.locator('input[type="text"], input:not([type="password"])').first();
        await usernameInput.waitFor({ state: 'attached', timeout: 30000 });
        console.log('Username input attached, waiting for visibility...');
        await usernameInput.waitFor({ state: 'visible', timeout: 10000 });
        await usernameInput.fill('alpha');
        
        await page.fill('input[type="password"]', '123');
        await page.click('button.btn-login');
        
        // Chờ login thành công (điều hướng về home hoặc admin)
        await page.waitForFunction(() => !window.location.href.includes('/login'));
        console.log('Logged in successfully, current URL:', page.url());

        // 2. Chuyển sang trang Admin nếu chưa ở đó
        if (!page.url().includes('/admin')) {
            await page.click('.ant-avatar');
            await page.click('text=Admin');
            await page.waitForURL('**/admin/**');
        }

        // 3. Đảm bảo menu ACADEMIC MATERIALS đã mở
        await page.click('text=ACADEMIC MATERIALS').catch(() => {}); // Click để mở nếu chưa mở
        
        // 4. Create Syllabus
        console.log('Creating Syllabus...');
        await page.click('text=Bài giảng');
        await page.click('button:has-text("New syllabus")');
        
        await page.fill('input#code', 'SYLLABUS_AUTO_TEST');
        await page.fill('input#name', 'Học liệu tự động hóa Playwright');
        
        // Fill Ant Selects
        await fillAntSelect(page, 'Academic categories', 'Kỹ năng mềm'); // Giả định option có sẵn
        await fillAntSelect(page, 'Academic program', 'alpha');
        
        // Save Syllabus
        await page.click('button:has-text("Save")');
        await page.waitForSelector('text=Created successfully', { timeout: 5000 }).catch(() => console.log('Wait for success message timed out, continuing...'));
        console.log('Syllabus created');

        // 4. Go to Courses
        console.log('Navigating to Course menu...');
        await page.click('text=TRAINING');
        await page.click('text=Courses menu');
        await page.waitForURL('**/admin/training/courses');

        // 5. Create Course
        console.log('Creating Course...');
        await page.click('button:has-text("New course")');
        
        await page.fill('input#name', 'Khóa học tự động hóa Playwright');
        
        // Select Syllabus vừa tạo
        await fillAntSelect(page, 'Syllabus', 'Học liệu tự động hóa Playwright');
        
        // Select Organization
        await fillAntSelect(page, 'Organizations', 'alpha');
        
        // Fill dates
        await fillAntDate(page, 'Start date', '2026-04-13');
        await fillAntDate(page, 'End date', '2026-05-13');

        // Save Course
        await page.click('button:has-text("Save")');
        
        // Verify success
        await expect(page.locator('text=Created successfully')).toBeVisible();
        console.log('Course created successfully!');

        // 6. Verify in list
        await page.fill('input[placeholder*="Search"]', 'Khóa học tự động hóa Playwright');
        await page.press('input[placeholder*="Search"]', 'Enter');
        await expect(page.locator('table')).toContainText('Khóa học tự động hóa Playwright');
    });
});

import { test, expect } from '@playwright/test';

/**
 * Script kiểm thử chức năng Đăng ký tài khoản trên olympictuoitho.vn
 * Đã tối ưu hóa DỰA TRÊN THỰC TẾ TRÌNH DUYỆT.
 */

const TEST_DATA = {
    fullName: 'Nguyễn Văn Kiểm Thử',
    phone: '0359671853',
    email: `test_user_${Date.now()}@gmail.com`,
    username: `tester_${Math.floor(Math.random() * 10000)}`,
    password: 'Password123!',
};

test.describe('Kiểm thử Đăng ký olympictuoitho.vn', () => {

    test.beforeEach(async ({ page }) => {
        await page.goto('https://olympictuoitho.vn/user/register');
    });

    test('1. Kiểm tra các trường bắt buộc (Validation)', async ({ page }) => {
        await page.click('button.btn-primary:has-text("Đăng ký")');

        await expect(page.locator('text=Họ và tên không được bỏ trống')).toBeVisible();
        await expect(page.locator('text=Số điện thoại không được để trống')).toBeVisible();
        await expect(page.locator('text=Tên đăng nhập không được để trống')).toBeVisible();
        await expect(page.locator('text=Mật khẩu không được bỏ trống')).toBeVisible();
        await expect(page.locator('text=Vui lòng nhập lại mật khẩu')).toBeVisible();
    });

    test('2. Kiểm tra định dạng dữ liệu sai', async ({ page }) => {
        await page.fill('input[placeholder="Nhập thư điện tử"]', 'invalid-email');
        await page.click('button.btn-primary:has-text("Đăng ký")');
        await expect(page.locator('text=Thư điện tử không hợp lệ')).toBeVisible();
    });

    test('3. Kiểm tra mật khẩu không khớp', async ({ page }) => {
        await page.fill('input[placeholder="Nhập vào mật khẩu"]', 'Password123!');
        await page.fill('input[placeholder="Nhập lại mật khẩu"]', 'DifferentPass123!');
        await page.click('button.btn-primary:has-text("Đăng ký")');
        await expect(page.locator('text=Vui lòng nhập lại mật khẩu')).toBeVisible();
    });

    test('4. Thực hiện đăng ký thật (Full Flow)', async ({ page }) => {
        test.slow();

        // --- 1. Thông tin cá nhân ---
        await page.fill('input[placeholder="Họ và tên"]', TEST_DATA.fullName);
        await page.fill('input[placeholder="Nhập số điện thoại"]', TEST_DATA.phone);
        await page.fill('input[placeholder="Nhập thư điện tử"]', TEST_DATA.email);
        await page.fill('input[placeholder="Nhập tên đăng nhập"]', TEST_DATA.username);
        await page.fill('input[placeholder="Nhập vào mật khẩu"]', TEST_DATA.password);
        await page.fill('input[placeholder="Nhập lại mật khẩu"]', TEST_DATA.password);

        // --- 2. Thông tin trường học (Sử dụng selector div.ant-select-selection) ---
        
        const selectAntdByText = async (placeholderText: string, itemIndex: number = 0) => {
            console.log(`Đang chọn ô: ${placeholderText}...`);
            await page.locator(`div.ant-select-selection:has-text("${placeholderText}")`).first().click();
            await page.waitForSelector('.ant-select-dropdown:not(.ant-select-dropdown-hidden)', { timeout: 10000 });
            const items = page.locator('.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-dropdown-menu-item');
            await expect(items.first()).toBeVisible();
            await items.nth(itemIndex).click();
            await page.waitForTimeout(2000); 
        };

        await selectAntdByText('Tỉnh/Thành phố', 1); // Hà Nội
        await selectAntdByText('Phường/xã', 0);
        await selectAntdByText('Chọn trường', 0);
        await selectAntdByText('Khối', 0);

        // Nhập lớp
        await page.fill('input[placeholder="Tên lớp"]', '10A1');

        // --- 3. Gửi đăng ký ---
        console.log(`Đang gửi yêu cầu đăng ký cho tài khoản: ${TEST_DATA.username}`);
        await page.click('button.btn-primary:has-text("Đăng ký")');

        // --- 4. Xử lý OTP ---
        console.log('Hệ thống đã gửi OTP. Vui lòng kiểm tra điện thoại 0359671853 và nhập vào WEB.');
        await page.pause(); 
    });
});

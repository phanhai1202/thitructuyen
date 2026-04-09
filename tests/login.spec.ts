import { test, expect } from '@playwright/test';

test.describe('Kiểm thử chức năng đăng nhập LotusLMS', () => {

  test.beforeEach(async ({ page }) => {
    // Truy cập trực tiếp vào trang đăng nhập
    await page.goto('https://test-beta.lotuslms.com/user/login');
  });

  test('đăng nhập thành công với tài khoản hợp lệ (Happy case)', async ({ page }) => {
    // TODO: Thay thế bằng tài khoản hợp lệ của bạn
    const validUsername = 'testuser';
    const validPassword = 'TestPassword123!';

    // 1. Điền Tên đăng nhập / Email
    await page.getByPlaceholder('Enter your login name').fill(validUsername);
    
    // 2. Điền Mật khẩu
    await page.getByPlaceholder('Enter your password').fill(validPassword);
    
    // 3. Nhấn nút Đăng nhập
    await page.getByRole('button', { name: 'Login' }).click();

    // 4. Kiểm tra sau khi đăng nhập thành công (VD: trang chuyển hướng, có avatar...)
    // Tạm thời comment lại, bạn có thể uncomment để sửa đường dẫn ứng với trang dashboard của bạn
    // await expect(page).toHaveURL(/.*dashboard/); 
  });

  test('đăng nhập thành công với tài khoản alpha/1', async ({ page }) => {
    // 1. Điền Tên đăng nhập
    await page.getByPlaceholder('Enter your login name').fill('alpha');
    
    // 2. Điền Mật khẩu
    await page.getByPlaceholder('Enter your password').fill('1');
    
    // 3. Nhấn nút Đăng nhập
    await page.getByRole('button', { name: 'Login' }).click();

    // 4. Kiểm tra sau khi đăng nhập thành công
    // await expect(page).toHaveURL(/.*dashboard/); 
  });

  test('hiển thị lỗi khi sai thông tin đăng nhập', async ({ page }) => {
    // Điền sai Tên đăng nhập và Mật khẩu
    await page.getByPlaceholder('Enter your login name').fill('invalidUser123');
    await page.getByPlaceholder('Enter your password').fill('wrongPassword');
    await page.getByRole('button', { name: 'Login' }).click();

    // Kiểm tra thông báo lỗi (Bạn sẽ cần sửa text ở dưới cho đúng với hộp thoại lỗi của hệ thống)
    // VD: await expect(page.getByText('Tài khoản hoặc mật khẩu không chính xác')).toBeVisible();
  });

  test('cảnh báo khi bỏ trống trường nhập liệu', async ({ page }) => {
    // Không nhập gì và ấn click
    await page.getByRole('button', { name: 'Login' }).click();

    // Kiểm tra thông báo bắt buộc nhập ở các trường
    // Tùy theo thiết kế, hệ thống có thể cảnh báo "Vui lòng nhập tên đăng nhập" hoặc highlight trường đỏ
  });
});

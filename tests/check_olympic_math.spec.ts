import { test, expect } from '@playwright/test';

test('Kiểm tra lỗi hiển thị công thức Toán', async ({ page }) => {
  test.setTimeout(90000);
  
  console.log('1. Đăng nhập vào hệ thống Olympic Tuổi Thơ...');
  await page.goto('https://olympictuoitho.vn/user/login');
  await page.waitForTimeout(2000);
  
  // Chụp ảnh để xem form đăng nhập
  await page.screenshot({ path: 'tests/olympic_login_form.png', fullPage: true });

  // Điền tài khoản
  await page.getByPlaceholder(/mã đăng nhập/i).fill('hs29').catch(() => page.fill('input[type="text"]', 'hs29'));
  await page.getByPlaceholder(/mật khẩu/i).fill('123').catch(() => page.fill('input[type="password"]', '123'));
  
  // Bấm đăng nhập (thử nhiều trường hợp text khác nhau)
  await page.locator('button', { hasText: /Đăng nhập/i }).first().click();
  
  console.log('2. Chờ đăng nhập và truy cập trang cuộc thi...');
  await page.waitForTimeout(5000);
  await page.goto('https://olympictuoitho.vn/student/contest/upcoming');
  await page.waitForTimeout(4000);
  
  console.log('3. Vào cuộc thi olympic test (hoặc chọn khối lớp)...');
  await page.screenshot({ path: 'tests/olympic_danh_sach.png', fullPage: true });

  // Thử bấm Chọn khối lớp
  const selectGradeBtn = page.locator('text="Chọn khối lớp của bạn để vào thi"').first();
  if (await selectGradeBtn.isVisible()) {
      await selectGradeBtn.click();
      console.log('Đã bấm Chọn khối lớp...');
      await page.waitForTimeout(1000);
      
      // Chọn đại Lớp 4 hoặc Lớp 5 (thường là Li của dropdown)
      const classOption = page.locator('li:has-text("Lớp 4"), li:has-text("Lớp 5"), div:has-text("Lớp 4")').first();
      if (await classOption.isVisible()) {
          await classOption.click();
          console.log('Đã chọn Lớp 4/5!');
          await page.waitForTimeout(2000);
      }
  }

  // Thử tìm nút làm bài tập luyện thi
  const startBtn = page.locator('button:has-text("Vào thi"), button:has-text("Làm bài"), a:has-text("Làm bài"), button:has-text("Luyện thi ngay")').first();
  if (await startBtn.isVisible()) {
      await startBtn.click();
      console.log('Đã bấm Bắt đầu thi!');
      await page.waitForTimeout(5000);
  } else {
      console.log('⚠️ Không tìm thấy nút Làm bài/Vào thi.');
  }
  
  console.log('4. Chụp ảnh màn hình hiển thị câu hỏi...');
  await page.screenshot({ path: 'tests/olympic_math_questions.png', fullPage: true });
  console.log('📸 Đã lưu ảnh vào: tests/olympic_math_questions.png');
});

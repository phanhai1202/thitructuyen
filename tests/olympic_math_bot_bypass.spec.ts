import { test, chromium } from '@playwright/test';

test('Vượt Bot Detection & Giả lập lỗi công thức Toán (hs29)', async () => {
  test.setTimeout(120000); // 2 phút

  console.log('1. Khởi tạo Chrome thật để vượt Bot Detection...');
  const context = await chromium.launchPersistentContext('', {
    headless: false,
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    args: ['--disable-blink-features=AutomationControlled']
  });

  const page = context.pages().length > 0 ? context.pages()[0] : await context.newPage();

  console.log('2. Đăng nhập hs29/123...');
  await page.goto('https://olympictuoitho.vn/user/login');
  await page.waitForTimeout(3000);
  await page.getByPlaceholder(/mã đăng nhập/i).fill('hs29').catch(() => page.fill('input[type="text"]', 'hs29'));
  await page.getByPlaceholder(/mật khẩu/i).fill('123').catch(() => page.fill('input[type="password"]', '123'));
  await page.locator('button', { hasText: /Đăng nhập/i }).first().click();
  
  console.log('Chờ hệ thống xác thực (10s)...');
  await page.waitForTimeout(10000);

  if (page.url().includes('logout=1')) {
      console.log('❌ Vẫn bị hệ thống chặn! URL:', page.url());
      await page.screenshot({ path: 'tests/olympic_bot_blocked.png', fullPage: true });
      await context.close();
      return;
  }

  console.log('3. Truy cập danh sách cuộc thi...');
  await page.goto('https://olympictuoitho.vn/student/contest/upcoming');
  await page.waitForTimeout(5000);

  console.log('4. Vào cuộc thi olympic test...');
  const selectGradeBtn = page.locator('text="Chọn khối lớp của bạn để vào thi"').first();
  if (await selectGradeBtn.isVisible()) {
      await selectGradeBtn.click();
      await page.waitForTimeout(1000);
      const classOption = page.locator('li:has-text("Lớp 4"), li:has-text("Lớp 5"), div:has-text("Lớp 4")').first();
      if (await classOption.isVisible()) await classOption.click();
      await page.waitForTimeout(2000);
  }

  const startBtn = page.locator('button:has-text("Vào thi"), button:has-text("Làm bài"), a:has-text("Làm bài"), button:has-text("Luyện thi ngay")').first();
  if (await startBtn.isVisible()) {
      await startBtn.click();
      console.log('Đã vào bài thi!');
      await page.waitForTimeout(5000);
  } else {
      // Có thể hệ thống không yêu cầu click vào thi nữa, hoặc URL khác
      console.log('Chưa thấy nút vào thi, nhưng sẽ tiếp tục check UI hiện tại.');
  }

  console.log('5. GIẢ LẬP CASE 1: Lỗi Mạng (Block CDN thư viện Toán)');
  // Giả lập thư viện MathJax bị lỗi do mạng chậm/block
  await page.route('**/*mathjax*', route => route.abort());
  await page.route('**/*katex*', route => route.abort());
  
  console.log('6. GIẢ LẬP CASE 2: Bật Google Dịch làm vỡ DOM Toán');
  // Chèn thuộc tính class của Google Translate để giả lập học viên bật dịch tự động
  await page.evaluate(() => {
      document.documentElement.classList.add('translated-ltr');
      document.body.innerHTML = document.body.innerHTML.replace(/\$([^\$]+)\$/g, '<font class="goog-text-highlight">$$$1$$</font>');
  });

  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'tests/olympic_math_error_simulation.png', fullPage: true });
  console.log('📸 Đã chụp ảnh kết quả vỡ công thức Toán tại: tests/olympic_math_error_simulation.png');

  await context.close();
});

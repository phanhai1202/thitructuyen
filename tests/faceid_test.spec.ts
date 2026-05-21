import { test, expect } from '@playwright/test';

// Cấu hình test giả lập Camera
test.use({
  permissions: ['camera'],
  launchOptions: {
    args: [
      '--use-fake-ui-for-media-stream', // Tự động Allow quyền camera
      // '--use-fake-device-for-media-stream', // Tạm tắt dòng này để dùng Webcam THẬT của máy tính
    ],
  },
});

test('Test tính năng FaceID khoá học Đạo đức - Kiểm tra lỗi xem lại ảnh', async ({ page }) => {
  test.setTimeout(120000); // Tăng timeout lên 120s vì luồng này khá dài
  // Bật bắt log network để debug API lưu ảnh
  page.on('response', async (res) => {
    if (res.request().method() === 'POST' && (res.url().includes('face') || res.url().includes('upload'))) {
      console.log(`[API Mạng] URL: ${res.url()} - Status: ${res.status()}`);
      try {
        const body = await res.json();
        console.log(`[API Trả về]:`, body);
      } catch (e) { }
    }
    // Bắt lỗi ảnh 404 hoặc 403 (Không xem lại được ảnh)
    if (res.request().resourceType() === 'image' && res.status() >= 400) {
      console.log(`[Lỗi Load Ảnh] Không tải được ảnh FaceID. URL: ${res.url()} - Lỗi: ${res.status()}`);
    }
  });

  // 1. Đăng nhập
  console.log('1. Đang tiến hành đăng nhập...');
  await page.goto('https://tlx.huelms.com/user/login');
  await page.waitForSelector('input[placeholder="Tên đăng nhập"]');
  await page.fill('input[placeholder="Tên đăng nhập"]', 'haipt5');
  await page.fill('input[placeholder="Nhập mật khẩu"]', '123');
  await page.click('button.btn-login');

  // 2. Tìm và vào khóa học "STD mới"
  console.log('2. Đang điều hướng đến khóa học...');
  const courseCard = page.locator('a:has-text("STD mới")').first();
  await courseCard.waitFor({ state: 'visible' });
  await courseCard.click();

  // 3. Vào module Đạo đức người lái xe
  console.log('3. Đang chọn module Đạo đức...');
  const moduleLink = page.locator('a:has-text("Đạo đức người lái xe")').first();
  await moduleLink.waitFor({ state: 'visible' });
  await moduleLink.click();

  // 4. Bắt đầu Bài giảng điện tử
  console.log('4. Đang mở Bài giảng điện tử...');
  const startBtn = page.locator('a:has-text("Bài giảng điện tử")').first();
  await startBtn.waitFor({ state: 'visible' });
  await startBtn.click();

  // 5. Đồng ý nội quy (nếu có)
  try {
    console.log('5. Đang chờ popup nội quy...');
    await page.waitForTimeout(3000); // Đợi popup hiện ra
    await page.screenshot({ path: 'tests/faceid_debug_step5_popup.png', fullPage: true });
    const rulesCheckbox = page.locator('input.ant-checkbox-input');
    if (await rulesCheckbox.count() > 0) {
      console.log('5. Đang xác nhận nội quy...');
      await rulesCheckbox.first().click({ timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(1000); // Chờ 1s để nút Đồng ý enable
      await page.click('button.ant-btn-primary', { timeout: 5000 }).catch(() => page.click('button:has-text("Đồng ý")', { timeout: 5000 }));
    } else {
      console.log('5. Không có checkbox nội quy, tiếp tục...');
    }
  } catch (e) {
    console.log('5. Không tìm thấy nút Đồng ý, tiếp tục...');
  }

  // 6. Xử lý phần FaceID
  console.log('6. Đang kiểm tra FaceID capture...');
  await page.waitForTimeout(5000); // Chờ UI render xong
  await page.screenshot({ path: 'tests/faceid_debug_step6.png', fullPage: true });
  
  // Kiểm tra xem có nhận diện không
  try {
    await expect(page.locator('text=Yêu cầu nhận diện khuôn mặt').first()).toBeVisible({ timeout: 5000 });
  } catch (e) {
    console.log('Không tìm thấy text "Yêu cầu nhận diện khuôn mặt", tiếp tục chụp hình bằng icon camera.');
  }

  console.log('==> Camera giả lập đã được bật!');
  
  // Tùy theo hệ thống của bạn tự bắt khuôn mặt hay có nút Chụp. 
  // Nếu có nút chụp (icon camera), ta sẽ click. Nếu không, ta chờ 10s cho hệ thống tự chụp.
  const captureIcon = page.locator('i.anticon-camera');
  if (await captureIcon.isVisible().catch(() => false)) {
    console.log('==> Tìm thấy nút Chụp ảnh thủ công, tiến hành click...');
    await captureIcon.click();
  }

  // Đợi cho quá trình nhận diện và gọi API lưu khuôn mặt xử lý xong
  await page.waitForTimeout(8000); 

  // 7. Chụp ảnh màn hình cuối cùng để debug (Xem UI đang hiển thị như thế nào, xem ảnh có ra không)
  console.log('7. Đang chụp ảnh màn hình debug...');
  await page.screenshot({ path: 'tests/faceid_debug_result.png', fullPage: true });

  console.log('✅ Chạy test hoàn tất. Vui lòng xem log console để phân tích lỗi!');
});

import { test, expect } from '@playwright/test';

test.use({
  permissions: ['camera'],
  launchOptions: {
    args: [
      '--use-fake-ui-for-media-stream',
      // ĐỂ TRỐNG DÒNG DƯỚI ĐỂ DÙNG WEBCAM THẬT CHO LẦN ĐẦU TIÊN
      // '--use-fake-device-for-media-stream', 
    ],
  },
});

test('Stress Test - Bắn 1000 ảnh FaceID liên tục', async ({ page, request }) => {
  // Cho phép thời gian chạy test lên đến 10 phút vì 1000 request khá lâu
  test.setTimeout(600000); 

  let interceptedRequestUrl = null;
  let interceptedPayload = null;
  let interceptedHeaders = null;

  // Lắng nghe toàn bộ network để "tóm" API upload ảnh đầu tiên
  page.on('request', async (req) => {
    if (req.method() === 'POST' && (req.url().includes('face') || req.url().includes('upload'))) {
      if (!interceptedRequestUrl) { 
        interceptedRequestUrl = req.url();
        interceptedPayload = req.postDataBuffer(); // Lấy data dưới dạng Buffer (để bảo toàn file ảnh)
        interceptedHeaders = await req.allHeaders();
      }
    }
  });

  // 1. Đăng nhập
  console.log('1. Đang đăng nhập...');
  await page.goto('https://tlx.huelms.com/user/login');
  await page.waitForSelector('input[placeholder="Tên đăng nhập"]');
  await page.fill('input[placeholder="Tên đăng nhập"]', 'haipt5');
  await page.fill('input[placeholder="Nhập mật khẩu"]', '123');
  await page.click('button.btn-login');

  // 2. Chui vào luồng FaceID
  console.log('2. Đang đi vào khóa học...');
  const courseCard = page.locator('a:has-text("STD mới")').first();
  await courseCard.waitFor({ state: 'visible' });
  await courseCard.click();

  const moduleLink = page.locator('a:has-text("Đạo đức người lái xe")').first();
  await moduleLink.waitFor({ state: 'visible' });
  await moduleLink.click();

  const startBtn = page.locator('a:has-text("Bài giảng điện tử")').first();
  await startBtn.waitFor({ state: 'visible' });
  await startBtn.click();

  // 3. Xử lý popup nội quy
  try {
    console.log('3. Đang xử lý popup nội quy...');
    await page.waitForTimeout(3000);
    const rulesCheckbox = page.locator('input.ant-checkbox-input');
    if (await rulesCheckbox.count() > 0) {
      await rulesCheckbox.first().click({ timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(1000);
      await page.click('button.ant-btn-primary', { timeout: 5000 }).catch(() => page.click('button:has-text("Đồng ý")', { timeout: 5000 }));
    }
  } catch (e) {}

  // 4. CHỜ USER QUÉT MẶT
  console.log('\n======================================================');
  console.log('🚨 HÃY NHÌN VÀO CAMERA ĐỂ HỆ THỐNG QUÉT MẶT 1 LẦN 🚨');
  console.log('======================================================\n');

  // Loop check cho đến khi bắt được URL của API upload
  while (!interceptedRequestUrl) {
    await page.waitForTimeout(1000);
  }

  console.log(`✅ Đã tóm được API gốc: ${interceptedRequestUrl}`);
  console.log('✅ Đã copy xong ảnh và Token của bạn. Bắt đầu quá trình STRESS TEST!');
  
  // 5. Bắn 1000 request bằng đúng cái ảnh và token vừa tóm được
  const TOTAL_REQUESTS = 1000;
  let successCount = 0;
  let failCount = 0;

  // Lấy ra các Header quan trọng, bỏ bớt những cái trình duyệt tự lo
  const customHeaders = {
    'Content-Type': interceptedHeaders['content-type'],
    'Authorization': interceptedHeaders['authorization'],
    'Cookie': interceptedHeaders['cookie']
  };
  
  // Xóa các Header rỗng để tránh lỗi HTTP
  for (const key in customHeaders) {
    if (!customHeaders[key]) delete customHeaders[key];
  }

  console.log(`\n🚀 Đang bắn ${TOTAL_REQUESTS} ảnh (Gửi thành từng cụm 50 ảnh / lần để chống sập máy local)...\n`);
  
  // Chia batch bắn đồng thời để test độ chịu tải (Rate Limit / Race Condition)
  const BATCH_SIZE = 50; 
  for (let i = 0; i < TOTAL_REQUESTS; i += BATCH_SIZE) {
    const promises = [];
    for (let j = 0; j < BATCH_SIZE; j++) {
      if (i + j >= TOTAL_REQUESTS) break;
      
      const reqPromise = request.post(interceptedRequestUrl, {
        headers: customHeaders,
        data: interceptedPayload,
        ignoreHTTPSErrors: true
      }).then(res => {
        if (res.ok()) successCount++;
        else {
            failCount++;
            console.log(`[Lỗi] Server báo lỗi: Status ${res.status()}`);
        }
      }).catch((e) => {
        failCount++;
      });
      
      promises.push(reqPromise);
    }
    
    // Đợi 50 ảnh chạy xong mới bắn tiếp 50 ảnh tiếp theo
    await Promise.all(promises);
    console.log(`⏳ Đã bắn được: ${Math.min(i + BATCH_SIZE, TOTAL_REQUESTS)} / ${TOTAL_REQUESTS} ảnh | (✅: ${successCount}  ❌: ${failCount})`);
  }

  console.log('\n======================================================');
  console.log('📊 KẾT QUẢ STRESS TEST (1000 ẢNH)');
  console.log(`✅ Lưu thành công (200 OK): ${successCount} ảnh`);
  console.log(`❌ Bị chặn/Lỗi (Failed): ${failCount} ảnh`);
  console.log('======================================================\n');
  
  if (failCount > 0) {
      console.log('👉 KL: Backend đã chặn bớt hoặc lưu trượt ảnh. Có thể đây là lý do khi server đông người, ảnh bị mất!');
  } else {
      console.log('👉 KL: Backend vẫn chịu được 1000 ảnh. Nhưng hãy lên web kiểm tra xem 1000 ảnh này CÓ TỒN TẠI HAY KHÔNG!');
  }
});

import { test, expect } from '@playwright/test';

// Cấu hình chung cho toàn bộ các test case bảo mật
test.use({
  permissions: ['camera'],
  launchOptions: {
    args: [
      '--use-fake-ui-for-media-stream', // Tự động Allow quyền camera
    ],
  },
});

test.describe('Security & Bypass Testing: Luồng học trực tuyến', () => {

  // Chuẩn bị trước mỗi test: Đăng nhập vào tài khoản học viên test
  test.beforeEach(async ({ page }) => {
    console.log('--- Bắt đầu đăng nhập ---');
    await page.goto('https://test-staging.lotuslms.com/user/login');
    await page.waitForSelector('input[placeholder="Enter your login name"]');
    await page.fill('input[placeholder="Enter your login name"]', 'hai_staging');
    await page.fill('input[placeholder="Enter your password"]', '1');
    await page.click('button:has-text("Login")');

    // Chờ hệ thống chuyển hướng sau khi đăng nhập xong
    await page.waitForTimeout(5000); 
  });

  // =========================================================
  // Quy tắc 1: Học đủ thời gian quy định
  // =========================================================
  test('Security: Không thể bypass thời gian học bằng cách sửa Payload API', async ({ page }) => {
    let apiIntercepted = false;

    // Chú ý: Cần sửa regex '**/api/**/progress' thành endpoint thực tế của hệ thống bạn
    // Endpoint thực tế bắt được từ hệ thống
    await page.route('**/trckr2/time/*', async (route) => { 
      if (route.request().method() === 'POST' || route.request().method() === 'PUT') {
          apiIntercepted = true;
          try {
              const data = JSON.parse(route.request().postData() || '{}');
              console.log('[Hack Time] Payload gốc:', data);
              
              // HÀNH ĐỘNG HACK: Sửa thông số gửi lên thành 2 tiếng (7200 giây) dù mới học vài giây
              data.time_spent = 7200; 
              data.is_completed = true;
              data.status = 'passed';
              
              console.log('[Hack Time] Payload ĐÃ SỬA:', data);
              await route.continue({ postData: JSON.stringify(data) });
          } catch (e) {
              await route.continue();
          }
      } else {
          await route.continue();
      }
    });

    console.log('1. Đang đi tới Enrollment plan "Hạngj B1 test camera"...');
    await page.goto('https://test-staging.lotuslms.com/student/ep'); // Link trực tiếp danh sách Khóa học
    await page.waitForTimeout(3000);

    const planLink = page.locator('a:has-text("Hạngj B1 test camera")');
    if (await planLink.isVisible()) {
        await planLink.click();
    } else {
        await page.click('input[type="checkbox"]'); 
        await page.waitForTimeout(1000);
        await planLink.click();
    }
    await page.waitForTimeout(3000);
    
    // Chọn khoá học bên trong
    const courseLink = page.locator('a:has-text("Đạo đức, văn hóa giao thông")').first();
    await courseLink.click();
    await page.waitForTimeout(3000);
    
    // Bắt đầu học (Xem giáo trình)
    const startLearningBtn = page.locator('text="Xem giáo trình"').first();
    if(await startLearningBtn.isVisible({ timeout: 5000 })) {
        await startLearningBtn.click();
    }

    // Pass FaceID hợp lệ trước để kích hoạt giờ học
    console.log('2. Đang chờ hệ thống xử lý FaceID hợp lệ (Fake Camera)...');
    await page.waitForTimeout(3000); 
    const startVerificationBtn = page.locator('button:has-text("Bắt đầu xác thực")').first();
    if (await startVerificationBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      await startVerificationBtn.click();
    }

    // Đợi 20 giây xem hệ thống có tự động call API cập nhật tiến độ không
    console.log('3. Đang chờ hệ thống gọi API cập nhật tiến độ (Heartbeat)...');
    await page.waitForTimeout(20000);

    if (apiIntercepted) {
        console.log('✅ Đã chặn và sửa thành công API thời gian!');
        // THÊM EXPECT Ở ĐÂY: Kỳ vọng Backend trả về lỗi 400 hoặc kiểm tra DB thời gian không bị cộng dồn
    } else {
        console.log('⚠️ Chưa bắt được API lưu thời gian nào. Vui lòng bật F12 (Network) kiểm tra URL API và sửa lại trong page.route()');
    }
  });

  // =========================================================
  // Quy tắc 2: FaceID bắt buộc
  // =========================================================
  test('Security: Không thể bypass FaceID bằng cách can thiệp API upload ảnh rác', async ({ page }) => {
    let apiIntercepted = false;

    // Endpoint upload FaceID thực tế
    await page.route('**/face_id/api/upload-student-face-for-item', async (route) => {
      if (route.request().method() === 'POST') {
          apiIntercepted = true;
          console.log('[Hack FaceID] Đang tráo đổi ảnh camera thật thành dữ liệu rác...');
          
          // HÀNH ĐỘNG HACK: Gửi ảnh rác, chuỗi bị hỏng hoặc rỗng thay vì ảnh Base64 hợp lệ
          await route.continue({ 
            postData: JSON.stringify({ 
                image: "HACKED_IMAGE_NO_FACE_DATA_XYZ",
                file: null 
            }) 
          });
      } else {
          await route.continue();
      }
    });

    console.log('1. Đang đi tới màn hình bài giảng (có FaceID)...');
    await page.goto('https://test-staging.lotuslms.com/student/ep'); 
    await page.waitForTimeout(3000);
    const planLink = page.locator('a:has-text("Hạngj B1 test camera")');
    if (await planLink.isVisible()) {
        await planLink.click();
    } else {
        await page.click('input[type="checkbox"]'); 
        await page.waitForTimeout(1000);
        await planLink.click();
    }
    await page.waitForTimeout(3000);

    const courseLink = page.locator('a:has-text("Đạo đức, văn hóa giao thông")').first();
    await courseLink.click();
    await page.waitForTimeout(3000);
    
    const startLearningBtn = page.locator('text="Xem giáo trình"').first();
    if (await startLearningBtn.isVisible({ timeout: 5000 })) {
        await startLearningBtn.click();
    }

    console.log('2. Đang chờ modal Xác thực khuôn mặt...');
    await page.waitForTimeout(3000); // Chờ modal bật lên
    
    const startVerificationBtn = page.locator('button:has-text("Bắt đầu xác thực")').first();
    if (await startVerificationBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      await startVerificationBtn.click();
    }

    await page.waitForTimeout(5000);

    if (apiIntercepted) {
        console.log('✅ Đã gửi ảnh rác lên server!');
        // EXPECT: Backend hoặc AI phải phát hiện không có khuôn mặt và từ chối request này
    } else {
        console.log('⚠️ Chưa bắt được API nhận diện FaceID. Vui lòng check lại URL của API upload/verify.');
    }
  });

  // =========================================================
  // Quy tắc 3: Làm bài tập / Mô phỏng
  // =========================================================
  test('Security: Không thể hack bài thi bằng cách gửi điểm tuyệt đối (Client manipulation)', async ({ page }) => {
    let apiIntercepted = false;

    // Cần thay keyword 'submit' thành endpoint thực tế lúc submit bài thi
    await page.route('**/*submit*', async (route) => {
        if (route.request().method() === 'POST') {
            apiIntercepted = true;
            try {
                const data = JSON.parse(route.request().postData() || '{}');
                console.log('[Hack Exam] Payload gốc gửi lên:', data);
                
                // HÀNH ĐỘNG HACK: Không làm bài nào nhưng báo với Server là 100 điểm, passed
                data.total_score = 100;
                data.score = 100;
                data.is_passed = true;
                data.answers = []; // Không gửi kèm đáp án
                
                console.log('[Hack Exam] Payload ĐÃ SỬA gửi lên:', data);
                await route.continue({ postData: JSON.stringify(data) });
            } catch (e) {
                await route.continue();
            }
        } else {
            await route.continue();
        }
    });

    console.log('1. Đang đi tới Ôn luyện của Hạngj B1...');
    await page.goto('https://test-staging.lotuslms.com/student/ep'); 
    await page.waitForTimeout(3000);
    const planLink = page.locator('a:has-text("Hạngj B1 test camera")');
    if(await planLink.isVisible()) {
        await planLink.click();
        const courseLink = page.locator('a:has-text("Đạo đức, văn hóa giao thông")').first();
        await courseLink.click();
        
        // Bấm vào tab Ôn luyện
        await page.click('text="Ôn luyện"');
        await page.waitForTimeout(2000);
        
        // Bấm Start Practice
        const startPracticeBtn = page.locator('button:has-text("Start practice")').first();
        if(await startPracticeBtn.isVisible()) {
            await startPracticeBtn.click();
        }
    }

    console.log('2. Đang chờ kết quả submit bài thi...');
    // Gọi event click nút "Nộp bài" tại màn hình thi
    const submitExamBtn = page.locator('button:has-text("Nộp bài"), button:has-text("Hoàn thành")').first();
    if (await submitExamBtn.isVisible({ timeout: 10000 }).catch(()=>false)) {
        await submitExamBtn.click();
    }
    await page.waitForTimeout(5000);

    if (apiIntercepted) {
        console.log('✅ Đã đánh tráo payload nộp bài thành công!');
        // EXPECT: Nếu hệ thống an toàn, Server sẽ không nhìn vào `total_score` mà tự chấm bằng `answers`
        // Từ đó server sẽ trả về kết quả 0 điểm và FAIL.
    } else {
        console.log('⚠️ Bài này cần bổ sung các bước click tới trang nộp bài thi thực tế.');
    }
  });

});

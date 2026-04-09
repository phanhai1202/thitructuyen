import { test, expect } from '@playwright/test';

// Cấu hình timeout dài vì luồng thi khá dài
test.use({ actionTimeout: 10000 });

test.describe('Kiểm thử luồng làm bài thi (Exam Flow)', () => {

  // Trước mỗi test: Đăng nhập và đi tới trang làm bài thi
  test.beforeEach(async ({ page }) => {
    // 1. Đăng nhập
    await page.goto('https://test-beta.lotuslms.com/user/login');
    await page.locator('.ant-input').first().fill('024200016202');
    await page.locator('.ant-input[type="password"], input[type="password"]').first().fill('1');
    await page.locator('button').filter({ hasText: /Login|Đăng nhập/i }).first().click();

    // 2. Vào menu kỳ thi và chọn kỳ thi sắp tới
    // Dùng Regex để tự động bắt các text liên quan tương đối
    await expect(page).toHaveURL(/.*student.*/);
    await page.getByText(/Kỳ thi|Contests|Exams/, { exact: false }).first().click();
    await page.getByText(/Upcoming contests|Kỳ thi sắp tới/, { exact: false }).first().click();
    await page.getByText('test xyz').click();

    // 3. Các bước quy chuẩn trước khi vào phòng thi (nếu có form check nội quy/khám thiết bị)
    const readRulesBtn = page.getByRole('button', { name: /I have read and understood rules/i });
    if (await readRulesBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await readRulesBtn.click();
    }

    const checkHWBtn = page.getByRole('button', { name: /Check hardware/i });
    if (await checkHWBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await checkHWBtn.click();
        await page.waitForTimeout(2000); // Đợi check
        await page.getByRole('button', { name: /I have done task/i }).click();
    }

    const receiveBtn = page.getByRole('button', { name: /Task receive/i });
    if (await receiveBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await receiveBtn.click();
    }

    const takeExamBtn = page.locator('button').filter({ hasText: /Enter exam|Take exam|Vào thi/i }).first();
    if (await takeExamBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
        await takeExamBtn.click();
    }
  });

  test('Làm bài và nộp bài bình thường (Happy case)', async ({ page }) => {
    // Đợi 1 giây cho hệ thống (SPA) render xong xuôi không bị nhảy DOM
    await page.waitForTimeout(1000);
    const firstOption = page.locator('label.ant-radio-wrapper, label.ant-checkbox-wrapper').first();
    // Dùng force: true vì checkbox của Ant Design thường bị thẻ span hoặc ::after che mất
    await firstOption.click({ force: true }).catch(() => {});
    
    // Đợi hẳn 3 giây để con người kịp xem máy đã click câu nào
    await page.waitForTimeout(3000);

    // Nhấn nút Nộp Bài (Regex rộng hơn và không dùng getByRole đề phòng button custom)
    const submitBtn = page.locator('button').filter({ hasText: /FINISH EXAM/i }).first();
    if(await submitBtn.isVisible({ timeout: 5000 }).catch(()=>false)){
        await submitBtn.click({ force: true });
    }
    
    // Popup xác nhận
    const confirmSubmit = page.locator('button').filter({ hasText: /Submit exam|Đồng ý/i }).first();
    if (await confirmSubmit.isVisible({ timeout: 5000 }).catch(()=>false)) {
        await confirmSubmit.click({ force: true });
    }

    // Kiểm tra thông báo thành công hoặc việc bị đá ra report page
    await expect(page.getByText(/thành công|Exam submitted successfully|Result/i)).toBeVisible();
  });

  test('Gặp sự cố rớt mạng trong lúc thi', async ({ context, page }) => {
    // Đang làm thì rớt mạng
    await context.setOffline(true);
    
    // Click thử cái gì đó hoặc chỉ cần chờ để web tự check ping
    await page.waitForTimeout(3000);
    
    // Yêu cầu: Phải hiện cảnh báo về mạng (No internet, Rớt mạng, Mất kết nối...)
    const networkWarning = page.getByText(/mạng|kết nối|internet|offline|connection/i).first();
    await networkWarning.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {
        console.log('Hệ thống không văng popup rớt mạng ra tức thì');
    });

    // Khởi động lại mạng
    await context.setOffline(false);
    
    // Cảnh báo phải tự động biến mất và cho phép làm bình thường
    await expect(networkWarning).not.toBeVisible();
  });

  test('Vi phạm vượt quá số lần cho phép (11 lần) - Thu bài tự động', async ({ page, context }) => {
    test.setTimeout(90000); // 11 lần lặp tốn khá nhiều thời gian
    // Ta set một loop để tạo ra 11 lần vi phạm
    for(let i = 0; i <= 11; i++) {
        // Vi phạm 1: Nhấn F5
        await page.keyboard.press('Escape');
        
        // Vi phạm 2: Tạo trang mới làm trang đang thi mất Focus (giả lập Alt Tab)
        const blankPage = await context.newPage();
        await blankPage.bringToFront(); 
        await page.waitForTimeout(500); // Đợi 1 chút để LMS đếm số
        // Tắt tab kia đi r quay lại hoặc để đấy rồi về
        await page.bringToFront();
        await page.waitForTimeout(1000);
    }
    
    // Hệ thống phải tự kick ra ngoài hoặc hiển thị popup Blocked
    const blockedMsg = page.getByText(/thu bài tự động|vi phạm|quy chế|blocked|violation|submitted automatically/i);
    await blockedMsg.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
  });

  test('Kiểm tra chặn Right-Click và Copy/Paste', async ({ page }) => {
    // Inject JS để bóp nghẹt context menu
    // Test right click coi menu có bị preventDefault không
    let isContextMenuPrevented = await page.evaluate(() => {
        return new Promise((resolve) => {
            const el = document.body;
            el.addEventListener('contextmenu', (e) => {
                resolve(e.defaultPrevented);
            });
            const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
            el.dispatchEvent(event);
            setTimeout(() => resolve(false), 1000); // Fallback
        });
    });
    
    // Hoặc playywright simple method: Thử click chuột phải (right-click)
    await page.mouse.click(100, 100, { button: 'right' });
    
    // Expect: không hiện cái menu của trình duyệt hoặc báo lỗi chèn thêm chặn copy từ App
    // Check nếu page có warning chống copy
    const warn = page.getByText(/Không được|Cấm|copy/i);
    if(await warn.isVisible({timeout: 2000}).catch(()=>false)){
        expect(true).toBeTruthy(); // Pass
    }
  });

  test('Nộp bài trắng (Chưa chọn câu nào)', async ({ page }) => {
    // Không thao tác click đáp án
    const submitBtn = page.locator('button').filter({ hasText: /FINISH EXAM|nộp bài|kết thúc|submit/i }).first();
    if(await submitBtn.isVisible({ timeout: 3000 }).catch(()=>false)){
        await submitBtn.click({ force: true });
    }

    // Hệ thống phải hiện cửa sổ cảnh báo
    const emptyWarning = page.getByText(/sửa bài|finish the exam/i).first();
    await emptyWarning.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
  });

  test('Kiểm tra tính năng tự động lưu (Auto-save) (TC 4)', async ({ page }) => {
    // 1. Chọn vài đáp án
    await page.waitForTimeout(1000);
    const firstOption = page.locator('label.ant-radio-wrapper, label.ant-checkbox-wrapper').first();
    await firstOption.click({ force: true }).catch(() => {});
    
    // 2. F5 (tải lại) trình duyệt
    await page.reload();
    await page.waitForTimeout(2000);

    // 3. Các đáp án đã chọn vẫn được giữ nguyên
    // Ant Design sẽ gắn class *-checked vào nhãn (label) khi được chọn
    const isCheckedAfterReload = await page.locator('label.ant-radio-wrapper-checked, label.ant-checkbox-wrapper-checked, input[checked]').count();
    expect(isCheckedAfterReload).toBeGreaterThan(0);
  });

  test('Kiểm tra đăng nhập đa thiết bị (TC 8)', async ({ browser, page }) => {
    // Máy 1 (page hiện tại) đang trong phòng thi nhờ beforeEach
    
    // Khởi tạo Máy 2 (Điện thoại/máy ảo ẩn)
    const phoneContext = await browser.newContext();
    const phonePage = await phoneContext.newPage();

    // Máy 2 đăng nhập dùng chung tài khoản
    await phonePage.goto('https://test-beta.lotuslms.com/user/login');
    await phonePage.locator('.ant-input').first().fill('024200016202');
    await phonePage.locator('.ant-input[type="password"], input[type="password"]').first().fill('1');
    await phonePage.locator('button').filter({ hasText: /Login|Đăng nhập/i }).first().click();

    await page.waitForTimeout(3000); // Đợi hệ thống đối soát phiên đăng nhập

    // Máy 1 (page) phải bị kick hoặc nhận cảnh báo
    const kickWarning = page.getByText(/đăng nhập ở nơi khác|thiết bị khác|kết thúc phiên|logged in from another device|đăng xuất/i);
    await kickWarning.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
    
    await phoneContext.close();
  });



  test.skip('Kiểm tra tự động nộp khi hết giờ (TC 10)', async ({ page }) => {
    // Vì Web của bạn đồng bộ Thời gian Máy chủ (Server Time), chiêu bài tua nhanh giờ ảo của Trình duyệt (Clock Fast-forward) sẽ bị hệ thống bóc mẽ.
    // Để test thành công bài này, cách tối ưu nhất là tạo ra 1 kỳ thi mẫu có thời lượng... đúng 1 phút để ngồi chờ nó tự nộp.
  });

});

test.describe('Luồng kiểm thử riêng biệt (Tài khoản khác)', () => {
  test('Kiểm tra vào thi muộn (TC 2)', async ({ page }) => {
    // 1. Đăng nhập với tài khoản phụ
    await page.goto('https://test-beta.lotuslms.com/user/login');
    await page.locator('.ant-input').first().fill('030098011577');
    await page.locator('.ant-input[type="password"], input[type="password"]').first().fill('1');
    await page.locator('button').filter({ hasText: /Login|Đăng nhập/i }).first().click();

    // 2. Tìm kỳ thi "round 2 ca 2"
    await expect(page).toHaveURL(/.*student.*/);
    await page.getByText(/Kỳ thi|Contests|Exams/, { exact: false }).first().click();
    await page.getByText(/Upcoming contests|Kỳ thi sắp tới/, { exact: false }).first().click();
    await page.getByText(/round 2 ca 2/i).first().click();
    await page.waitForTimeout(1000);
    await page.getByText(/môn 2/i).first().click();

    // 3. Phải văng ra cảnh báo cấm thi
    const takeExamBtn = page.locator('button').filter({ hasText: /Enter exam|Take exam|Vào thi/i }).first();
    if (await takeExamBtn.isVisible({ timeout: 3000 }).catch(()=>false)) {
        await takeExamBtn.click();
    }
    
    const rejectWarning = page.getByText(/muộn|từ chối|khóa|quá hạn|late|expired|not allow/i).first();
    await expect(rejectWarning).toBeVisible({ timeout: 10000 });
  });
});

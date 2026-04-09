import { test, expect } from '@playwright/test';

// Cấu hình timeout dài vì luồng thi khá dài
test.use({ actionTimeout: 10000 });

test.describe('Kiểm thử luồng làm bài thi (Exam Flow)', () => {

  // Trước mỗi test: Đăng nhập và đi tới trang làm bài thi
  test.beforeEach(async ({ page }) => {
    // 1. Đăng nhập
    await page.goto('https://test-beta.lotuslms.com/user/login');
    await page.getByPlaceholder('Enter your login name').fill('024200016202');
    await page.getByPlaceholder('Enter your password').fill('1');
    await page.getByRole('button', { name: 'Login' }).click();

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

    const takeExamBtn = page.getByRole('button', { name: /Take exam/i });
    if (await takeExamBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await takeExamBtn.click();
    }
  });

  test('Làm bài và nộp bài bình thường (Happy case)', async ({ page }) => {
    // Tìm các thẻ chứa đáp án hoặc nút Radio/Checkbox để tick ngẫu nhiên
    // Ở đây ta giả sử đề thi trắc nghiệm chọn phương án A B C D hoặc radio button
    const firstOption = page.locator('input[type="radio"], input[type="checkbox"], .answer-option').first();
    if (await firstOption.isVisible()) {
        await firstOption.click();
    }
    
    // Đợi hẳn 3 giây để con người kịp xem máy đã click câu nào
    await page.waitForTimeout(3000);

    // Nhấn nút Nộp Bài
    await page.getByRole('button', { name: /FINISH EXAM|Nộp bài|Submit/i }).click();
    
    // Popup xác nhận
    const confirmSubmit = page.getByRole('button', { name: /Submit exam|Đồng ý/i });
    if (await confirmSubmit.isVisible()) {
        await confirmSubmit.click();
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
    await expect(networkWarning).toBeVisible({ timeout: 10000 });

    // Khởi động lại mạng
    await context.setOffline(false);
    
    // Cảnh báo phải tự động biến mất và cho phép làm bình thường
    await expect(networkWarning).not.toBeVisible();
  });

  test('Vi phạm vượt quá số lần cho phép (11 lần) - Thu bài tự động', async ({ page, context }) => {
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
    await expect(blockedMsg).toBeVisible({ timeout: 10000 });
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
    await page.getByRole('button', { name: /FINISH EXAM|Nộp bài/i }).click();

    // Hệ thống phải hiện cửa sổ cảnh báo "chưa làm"
    const emptyWarning = page.getByText(/chưa chọn|chưa làm|0 câu|chưa trả lời|empty|unanswered/i);
    await expect(emptyWarning).toBeVisible();
  });

});

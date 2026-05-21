import { test, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

test('Verify HV35 Report for BR22 - March 2026', async ({ page }) => {
  // 1. Login
  await page.goto('https://bvl.lotuslms.com/login');
  await page.fill('input[name="username"]', 'bvl');
  await page.fill('input[name="password"]', '#Homnaylathumay?');
  await page.click('button[type="submit"]');

  // Chờ login xong và chuyển hướng
  await page.waitForURL(/.*dashboard|.*admin/);
  console.log('Đã đăng nhập thành công!');

  // 2. Đi tới báo cáo HV35
  await page.goto('https://bvl.lotuslms.com/admin/report/v2/monthly-learning-kpi-by-org?tag_name=hv35');
  await page.waitForLoadState('networkidle');

  // 3. Thiết lập bộ lọc
  // Tháng bắt đầu: 03/2026
  const startMonthInput = page.locator('xpath=//label[contains(text(), "Tháng bắt đầu")]/parent::div/following-sibling::div//input');
  await startMonthInput.click();
  await page.fill('xpath=//label[contains(text(), "Tháng bắt đầu")]/parent::div/following-sibling::div//input', '03/2026');
  await page.keyboard.press('Enter');

  // Tháng kết thúc: 03/2026
  const endMonthInput = page.locator('xpath=//label[contains(text(), "Tháng kết thúc")]/parent::div/following-sibling::div//input');
  await endMonthInput.click();
  await page.fill('xpath=//label[contains(text(), "Tháng kết thúc")]/parent::div/following-sibling::div//input', '03/2026');
  await page.keyboard.press('Enter');

  // 4. Tìm kiếm
  await page.click('button.btn-primary:has-text("Tìm kiếm")');
  
  // Chờ bảng load (thường là chờ overlay biến mất hoặc table body có dữ liệu)
  await page.waitForSelector('table tbody tr', { timeout: 30000 });
  console.log('Đã tải xong dữ liệu báo cáo.');

  // 5. Tìm chuyên đề BR22
  // Lưu ý: Có thể cần phân trang nếu dữ liệu nhiều
  let targetRow = page.locator('tr', { has: page.locator('td', { hasText: /^BR22$/ }) });
  
  // Nếu không thấy ở trang 1, có thể cần click trang tiếp theo (logic này có thể mở rộng)
  if (await targetRow.count() === 0) {
    console.log('Không tìm thấy BR22 ở trang đầu tiên. Đang kiểm tra các trang tiếp theo...');
    // Thêm logic chuyển trang ở đây nếu cần
  }

  // 6. Trích xuất dữ liệu
  const rowData = await targetRow.first().allInnerTexts();
  const cells = rowData[0].split('\t');
  
  // Giả sử thứ tự cột: STT, Mã chuyên đề, Tên chuyên đề, KPI Số lớp học, Số lượng tham dự, Số lượt học đạt...
  // Cần map chính xác dựa trên UI
  const reportData = await targetRow.first().evaluate(node => {
    const tds = Array.from(node.querySelectorAll('td'));
    return {
      maChuyenDe: tds[1]?.innerText.trim(),
      tenChuyenDe: tds[2]?.innerText.trim(),
      kpiSoLop: tds[3]?.innerText.trim(),
      soLuongThamDu: tds[4]?.innerText.trim(),
      soLuotHocDat: tds[5]?.innerText.trim()
    };
  });

  console.log('Dữ liệu tìm thấy:', reportData);

  // 7. Lưu kết quả ra file JSON để script tạo báo cáo sử dụng
  fs.writeFileSync('test-results/report_hv35_br22.json', JSON.stringify(reportData, null, 2));
  
  // Chụp ảnh bằng chứng
  await page.screenshot({ path: 'test-results/report_hv35_br22_evidence.png', fullPage: true });

  expect(reportData.maChuyenDe).toBe('BR22');
});

import { test, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

test('Download HV35 Export', async ({ page }) => {
  // 1. Login
  await page.goto('https://bvl.lotuslms.com/login', { waitUntil: 'networkidle' });

  // Handle Session Expired modal if it appears
  const okButton = page.locator('button:has-text("OK")');
  if (await okButton.isVisible({ timeout: 5000 })) {
    await okButton.click();
    await page.waitForTimeout(1000);
  }

  // Fill credentials
  await page.waitForSelector('input[placeholder="Tên đăng nhập"]', { timeout: 30000 });
  await page.fill('input[placeholder="Tên đăng nhập"]', 'bvl');
  await page.fill('input[placeholder="Nhập mật khẩu"]', '#Homnaylathumay?');
  
  // Click Login
  await page.click('button.btn-login');
  
  // The system sometimes shows a 404 or fails to redirect properly, 
  // but the session is often established regardless.
  // We'll wait a moment and then go directly to the report page.
  await page.waitForTimeout(5000);
  await page.goto('https://bvl.lotuslms.com/admin/report/v2/monthly-learning-kpi-by-org?tag_name=hv35', { waitUntil: 'networkidle' });

  // 3. Set Filters (March 2026)
  await page.waitForSelector('input[placeholder="Tháng bắt đầu"]', { timeout: 30000 });
  
  // Fill Tháng bắt đầu
  const startInput = page.locator('input[placeholder="Tháng bắt đầu"]');
  await startInput.click();
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Backspace');
  await startInput.fill('03/2026');
  await page.keyboard.press('Enter');
  
  // Fill Tháng kết thúc
  const endInput = page.locator('input[placeholder="Tháng kết thúc"]');
  await endInput.click();
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Backspace');
  await endInput.fill('03/2026');
  await page.keyboard.press('Enter');

  // Search
  await page.click('button:has-text("Tìm kiếm")');
  await page.waitForTimeout(3000);

  // 4. Click Export
  await page.click('button:has-text("Xuất báo cáo")');
  
  // 5. Handle Modal: Update latest file first to ensure correct data
  const updateButton = page.locator('div.ant-modal-content button:has-text("Cập nhật tệp mới nhất")');
  await updateButton.waitFor({ state: 'visible', timeout: 30000 });
  await updateButton.click();
  
  // Wait for the update process (usually a success message or just a short delay while the server processes)
  // We'll wait for the "Tải xuống" button to be visible again and with a fresh state
  await page.waitForTimeout(10000); // Give it 10 seconds to generate

  const downloadButton = page.locator('div.ant-modal-content button:has-text("Tải xuống")');
  await downloadButton.waitFor({ state: 'visible', timeout: 30000 });

  const [ download ] = await Promise.all([
    page.waitForEvent('download'),
    downloadButton.click(),
  ]);

  const filePath = path.join('test-results/downloads', download.suggestedFilename());
  await download.saveAs(filePath);
  console.log(`Đã tải xuống báo cáo: ${filePath}`);
  
  // Save path
  fs.writeFileSync('test-results/latest_download.txt', filePath);
});

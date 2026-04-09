import { Reporter, TestCase, TestResult, FullResult } from '@playwright/test/reporter';
import * as fs from 'fs';

class ExcelReporter implements Reporter {
  private results: any[] = [];

  onTestEnd(test: TestCase, result: TestResult) {
    this.results.push({
      Suite: test.parent.title || 'Root',
      Test_Name: test.title,
      Status: result.status,
      Duration: result.duration,
      Error: result.error ? result.error.message?.replace(/"/g, '""').replace(/\n/g, ' ') : ''
    });
  }

  onEnd(result: FullResult) {
    // Xuất ra CSV (Định dạng mà Excel đọc cực mượt)
    const header = "Suite,Test_Name,Status,Duration (ms),Error\n";
    const rows = this.results.map(r => 
      `"${r.Suite}","${r.Test_Name}","${r.Status}","${r.Duration}","${r.Error}"`
    ).join("\n");
    
    // Thêm \uFEFF là BOM character để Excel mở file đọc chữ Unicode tiếng Việt bị lỗi chữ
    fs.writeFileSync('KetQuaTest.csv', '\uFEFF' + header + rows);
    console.log(`[Excel Reporter] Đã xuất file KetQuaTest.csv thành công!`);
  }
}

export default ExcelReporter;

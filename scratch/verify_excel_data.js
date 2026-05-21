const XLSX = require('xlsx');
const fs = require('fs');
const path = require('path');

async function verifyData() {
    try {
        // 1. Đọc dữ liệu Web (JSON)
        const webData = JSON.parse(fs.readFileSync('test-results/web_data.json', 'utf8'));
        
        // 2. Đọc file Excel vừa tải xuống
        const latestDownloadPath = fs.readFileSync('test-results/latest_download.txt', 'utf8').trim();
        const workbook = XLSX.readFile(latestDownloadPath);
        const sheetName = workbook.SheetNames[0];
        const sheetData = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);

        console.log(`Đang phân tích ${sheetData.length} dòng từ Excel...`);

        const results = [];
        let errorCount = 0;

        // 3. So sánh
        // Lưu ý: Tên cột trong Excel có thể khác, cần ánh xạ đúng
        // Giả sử cột: 'Mã chuyên đề', 'Tên chuyên đề', 'KPI Số lớp học', 'Số lượng tham dự', 'Số lượt học đạt'
        sheetData.forEach(row => {
            const ma = row['Mã chuyên đề'] || row['Mã'];
            if (!ma) return;

            const expected = webData[ma];
            if (!expected) {
                // Nếu không thấy trên web, có thể là dòng thừa hoặc mã khác
                return;
            }

            const actual = {
                lop: parseInt(row['KPI Số lớp học'] || row['Số lớp'] || 0),
                thamDu: parseInt(row['Số lượng tham dự'] || row['Tham dự'] || 0),
                dat: parseInt(row['Số lượt học đạt'] || row['Học đạt'] || 0)
            };

            const isError = actual.lop !== expected.Lop || 
                          actual.thamDu !== expected.ThamDu || 
                          actual.dat !== expected.Dat;

            if (isError) errorCount++;

            results.push({
                ma,
                ten: expected.Ten,
                expected,
                actual,
                isError
            });
        });

        // 4. Tạo HTML Report
        const html = generateReport(results, errorCount);
        fs.writeFileSync('BaoCao_DoiSoat_Full.html', html);
        console.log(`Đã tạo báo cáo đối soát: BaoCao_DoiSoat_Full.html với ${errorCount} lỗi.`);

    } catch (err) {
        console.error('Lỗi khi đối soát:', err);
    }
}

function generateReport(results, errorCount) {
    const rows = results.map(r => `
        <tr class="${r.isError ? 'error-row' : ''}">
            <td>${r.ma}</td>
            <td>${r.ten}</td>
            <td>${r.expected.Lop} / <span class="actual">${r.actual.lop}</span> ${r.actual.lop !== r.expected.Lop ? '❌' : '✅'}</td>
            <td>${r.expected.ThamDu} / <span class="actual">${r.actual.thamDu}</span> ${r.actual.thamDu !== r.expected.ThamDu ? '❌' : '✅'}</td>
            <td>${r.expected.Dat} / <span class="actual">${r.actual.dat}</span> ${r.actual.dat !== r.expected.Dat ? '❌' : '✅'}</td>
        </tr>
    `).join('');

    return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>Báo cáo Đối soát Web vs Excel</title>
    <style>
        body { font-family: sans-serif; padding: 20px; background: #f4f7f6; }
        .container { max-width: 1200px; margin: 0 auto; background: white; padding: 30px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        h1 { color: #333; }
        .summary { margin-bottom: 20px; padding: 15px; border-radius: 5px; background: ${errorCount > 0 ? '#fff1f0' : '#f6ffed'}; border: 1px solid ${errorCount > 0 ? '#ffa39e' : '#b7eb8f'}; }
        table { width: 100%; border-collapse: collapse; margin-top: 20px; }
        th { background: #fafafa; padding: 12px; border: 1px solid #e8e8e8; text-align: left; }
        td { padding: 12px; border: 1px solid #e8e8e8; }
        .error-row { background-color: #fff1f0; color: #cf1322; }
        .actual { font-weight: bold; }
        .tag { padding: 2px 8px; border-radius: 4px; font-size: 12px; }
    </style>
</head>
<body>
    <div class="container">
        <h1>Báo cáo Đối soát Dữ liệu HV35 (Tháng 03/2026)</h1>
        <div class="summary">
            <strong>Kết quả:</strong> Tìm thấy ${results.length} chuyên đề. 
            <span style="color: ${errorCount > 0 ? 'red' : 'green'}">Phát hiện ${errorCount} lỗi sai lệch.</span>
        </div>
        <table>
            <thead>
                <tr>
                    <th>Mã chuyên đề</th>
                    <th>Tên chuyên đề</th>
                    <th>KPI Lớp (Web / Excel)</th>
                    <th>Tham dự (Web / Excel)</th>
                    <th>Đạt (Web / Excel)</th>
                </tr>
            </thead>
            <tbody>
                ${rows}
            </tbody>
        </table>
    </div>
</body>
</html>
    `;
}

verifyData();

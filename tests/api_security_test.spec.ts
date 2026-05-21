import { test, expect } from '@playwright/test';

test.describe('Advanced API Security Testing (Backend Hacks)', () => {
  test.setTimeout(180000); 

  const apiUrlTracker = 'https://test-staging-api.lotuslms.com/time-tracking/api/track-time';
  
  // Payload gốc người dùng cung cấp (dùng multipart/form-data)
  const basePayload = {
      'page_id': 'practice-exam',
      'item_id': '57276285',
      'time_spent': '20.15',
      'metadata[user_iid]': '1938247',
      'submit': '1',
      '_sand_ajax': '1',
      '_sand_platform': '3',
      '_sand_readmin': '1',
      '_sand_is_wan': 'false',
      '_sand_domain': 'alpha',
      '_sand_web_url': 'https://test-staging.lotuslms.com/learn/course/learn/57280224/57276284-57276284/57276284-57276285-1/mo-phong.html',
      '_sand_device_uuid': '1124c184-88ce-4ff1-929f-7436f012c7fe',
      '_sand_session_id': '5e040cf2-6e55-4243-8892-cb6d70601eb3',
      '_sand_use_internal_network': '0',
      'allow_cache_api_cdn': '1',
      '_sand_token': 'c2a50_Co73o',
      '_sand_uiid': '1938247',
      '_sand_uid': '6a03dce388fd8b95bc0f49eb',
      'lang': 'vn',
      '_sand_user_agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36',
      '_sand_ri': 'b1a9dcac0e86795df6a41b49dbb3569b',
      '_sand_rit': '333a7496358eccce261173153ec962cd:eKat6EVKveKWL0/u8dq/5/p2rzPPA5scz1J9H0snHaSPRvIJLuMC0wMsBODn7/jN'
  };

  test('1. Tấn Công Data Manipulation (Gửi thời gian học Âm & Khổng lồ)', async ({ request }) => {
    console.log('\n--- Bắt đầu Test: Fuzzing API Thời gian ---');

    // Kịch bản A: Gửi thời gian ÂM
    const payloadNegative = { ...basePayload, time_spent: '-99999' };
    console.log('Gửi Payload Hack (Thời gian ÂM):', payloadNegative.time_spent);
    let res = await request.post(apiUrlTracker, { multipart: payloadNegative });
    let body = await res.json().catch(() => ({}));
    console.log(`Kết quả trả về -> Status: ${res.status()}`, body);
    if (res.status() === 200 || res.status() === 201) {
        if(body.error) {
           console.log('✅ TỐT: Backend trả về 200 nhưng có mã lỗi bên trong JSON.');
        } else {
           console.log('❌ LỖI BẢO MẬT: Backend đã lưu thành công một record thời gian ÂM!');
        }
    } else {
        console.log('✅ TỐT: Backend đã từ chối data ÂM hợp lý.');
    }

    // Kịch bản B: Gửi thời gian KHỔNG LỒ (10 năm học trong 1 giây)
    const payloadHuge = { ...basePayload, time_spent: '315360000' };
    console.log('\nGửi Payload Hack (Thời gian Khổng lồ):', payloadHuge.time_spent);
    res = await request.post(apiUrlTracker, { multipart: payloadHuge });
    body = await res.json().catch(() => ({}));
    console.log(`Kết quả trả về -> Status: ${res.status()}`, body);
    if (res.status() === 200 || res.status() === 201) {
        if(body.error) {
           console.log('✅ TỐT: Backend trả về 200 nhưng có mã lỗi bên trong JSON.');
        } else {
           console.log('❌ LỖI BẢO MẬT: Backend dễ dàng tin tưởng số liệu thời gian phi lý!');
        }
    } else {
        console.log('✅ TỐT: Backend đã kiểm tra chặn số liệu vô lý.');
    }
  });

  test('2. Tấn Công Race Condition (Bắn 50 request cùng lúc vào API thời gian)', async ({ request }) => {
    console.log('\n--- Bắt đầu Test: Race Condition ---');

    console.log('Đang thực hiện bắn dồn dập 50 requests CÙNG LÚC vào Server...');
    const payloadRace = { ...basePayload, time_spent: '60' }; // Cộng 60s
    
    let promises = [];
    for(let i = 0; i < 50; i++) {
        promises.push(request.post(apiUrlTracker, { multipart: payloadRace }));
    }

    const startTime = Date.now();
    const responses = await Promise.all(promises);
    const endTime = Date.now();

    let successCount = 0;
    let errorCount = 0;

    for (let res of responses) {
        if (res.status() === 200 || res.status() === 201) {
            const body = await res.json().catch(() => ({}));
            if (!body.error) successCount++;
            else errorCount++;
        } else {
            errorCount++;
        }
    }

    console.log(`Thời gian xử lý 50 requests: ${endTime - startTime}ms`);
    console.log(`Kết quả: ✅ Thành công (Ghi nhận điểm): ${successCount} | ❌ Bị chặn/Lỗi: ${errorCount}`);

    if (successCount > 1) {
        console.log('❌ LỖI BẢO MẬT TRẦM TRỌNG: Backend đã ghi nhận cộng dồn quá nhiều lần cho cùng một thời điểm! Học viên có thể hack x50 tốc độ thời gian học bằng cách dùng tool chặn/gửi request nhiều lần.');
    } else {
        console.log('✅ TUYỆT VỜI: Backend có cơ chế Rate Limit hoặc Lock Database chống Race Condition tốt.');
    }
  });

});

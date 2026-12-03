/**
 * SAFESTAY COMPREHENSIVE REGRESSION, CONTRACT, CONCURRENCY & SECURITY SUITE (A1 - D3)
 *
 * Runs against an ephemeral in-process Express + Socket.IO server backed by SQL Server
 * plus local mock Gemini/OpenAI HTTP servers. Cleans up synthetic test records on exit.
 *
 * Usage:
 *   cd "D:\7.Du An\Tim Tro"
 *   node tests/regression.test.js
 */
process.env.NODE_ENV = 'test';
process.env.ALLOW_TEST_FIXTURES = 'true';
process.env.ENABLE_TEST_OTP_CAPTURE = 'true';
process.env.ALLOW_SIMULATED_DEPOSIT = 'false';

const assert = require('assert');
const http = require('http');
const path = require('path');
const { io: ClientIO } = require(path.join(__dirname, '../frontend/node_modules/socket.io-client'));

const { app, server } = require('../backend/src/server');
const { getPool, sql } = require('../backend/src/config/db');
const { seedTestFixtures } = require('../backend/src/utils/seedTestFixtures');
const { calculateMonthlyCost, calculateVoucherDiscount } = require('../backend/src/utils/costCalculator');
const { parseVietnamDateTime } = require('../backend/src/routes/appointments');
const { parseUserQuery, parseVietnameseBudget } = require('../backend/src/services/aiService');
const { generateChatCompletion } = require('../backend/src/services/llmAdapter');
const { expireOverdueVoucherHolds } = require('../backend/src/services/voucherService');

const createdIds = {
  users: [],
  rooms: [],
  campaigns: [],
  claims: [],
  appointments: [],
  invitations: [],
  conversations: [],
};

let baseUrl = '';
let serverPort = 0;

async function apiReq(urlPath, { method = 'GET', token = null, body = null, headers = {} } = {}) {
  const h = { 'Content-Type': 'application/json', ...headers };
  if (token) h.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers: h,
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  const ct = res.headers.get('content-type') || '';
  if (ct.includes('application/json')) data = await res.json();
  else data = await res.text();
  return { status: res.status, data };
}

async function loginAs(email, password) {
  const r = await apiReq('/api/auth/login', {
    method: 'POST',
    body: { email, matKhau: password },
  });
  assert.strictEqual(r.status, 200, `Login failed for ${email}: ${JSON.stringify(r.data)}`);
  return r.data;
}

function getNextVietnamSlot(daysAhead = 2, time = '10:00') {
  const dt = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000 + 7 * 60 * 60 * 1000);
  return { date: dt.toISOString().slice(0, 10), time };
}

async function cleanup() {
  const pool = await getPool();
  try {
    if (createdIds.claims.length > 0) {
      await pool.request().query(`DELETE FROM LICHSUUUDAI WHERE LoaiDoiTuong = 'YEU_CAU' AND MaDoiTuong IN (${createdIds.claims.join(',')})`);
      await pool.request().query(`DELETE FROM YEUCAUUUDAI WHERE MaYeuCau IN (${createdIds.claims.join(',')})`);
    }
    if (createdIds.campaigns.length > 0) {
      await pool.request().query(`DELETE FROM YEUCAUUUDAI WHERE MaUuDai IN (${createdIds.campaigns.join(',')})`);
      await pool.request().query(`DELETE FROM UUDAITINDANG WHERE MaUuDai IN (${createdIds.campaigns.join(',')})`);
      await pool.request().query(`DELETE FROM LICHSUUUDAI WHERE LoaiDoiTuong = 'CHIEN_DICH' AND MaDoiTuong IN (${createdIds.campaigns.join(',')})`);
      await pool.request().query(`DELETE FROM CHUONGTRINHUUDAI WHERE MaUuDai IN (${createdIds.campaigns.join(',')})`);
    }
    if (createdIds.appointments.length > 0) {
      await pool.request().query(`DELETE FROM DANHGIA WHERE MaLich IN (${createdIds.appointments.join(',')})`);
      await pool.request().query(`DELETE FROM LICHXEMPHONG WHERE MaLich IN (${createdIds.appointments.join(',')})`);
    }
    if (createdIds.rooms.length > 0) {
      await pool.request().query(`DELETE FROM DANHGIA WHERE MaTin IN (${createdIds.rooms.join(',')})`);
      await pool.request().query(`DELETE FROM LICHXEMPHONG WHERE MaTin IN (${createdIds.rooms.join(',')})`);
      await pool.request().query(`DELETE FROM PHONGYEUTHICH WHERE MaTin IN (${createdIds.rooms.join(',')})`);
      await pool.request().query(`DELETE FROM TINDANG WHERE MaTin IN (${createdIds.rooms.join(',')})`);
    }
    if (createdIds.invitations.length > 0) {
      await pool.request().query(`DELETE FROM LOIMOIKETNOI WHERE MaLoiMoi IN (${createdIds.invitations.join(',')})`);
    }
    if (createdIds.conversations.length > 0) {
      await pool.request().query(`DELETE FROM TINNHAN WHERE MaCuocTroChuyen IN (${createdIds.conversations.join(',')})`);
      await pool.request().query(`DELETE FROM THANHVIENCUOCTROCHUYEN WHERE MaCuocTroChuyen IN (${createdIds.conversations.join(',')})`);
      await pool.request().query(`DELETE FROM CUOCTROCHUYEN WHERE MaCuocTroChuyen IN (${createdIds.conversations.join(',')})`);
    }
    if (createdIds.users.length > 0) {
      await pool.request().query(`DELETE FROM YEUCAUXACMINH WHERE MaNguoiDung IN (${createdIds.users.join(',')})`);
      await pool.request().query(`DELETE FROM THONGBAO WHERE MaNguoiDung IN (${createdIds.users.join(',')})`);
      await pool.request().query(`DELETE FROM CHUTRO WHERE MaNguoiDung IN (${createdIds.users.join(',')})`);
      await pool.request().query(`DELETE FROM SINHVIEN WHERE MaNguoiDung IN (${createdIds.users.join(',')})`);
      await pool.request().query(`DELETE FROM NGUOIDUNG WHERE MaNguoiDung IN (${createdIds.users.join(',')})`);
    }
  } catch (e) {
    console.warn('[Cleanup Warning]', e.message);
  }
}

async function run() {
  let passed = 0;
  let failed = 0;

  async function test(label, fn) {
    try {
      process.stdout.write(`• [${label}] ... `);
      await fn();
      console.log('PASS');
      passed++;
    } catch (err) {
      console.log('FAIL:', err.message);
      failed++;
    }
  }

  // Start ephemeral HTTP server
  await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      serverPort = server.address().port;
      baseUrl = `http://127.0.0.1:${serverPort}`;
      resolve();
    });
  });

  const seeded = await seedTestFixtures();
  const pw = seeded.password;
  const adminAuth = await loginAs('test.admin@safestay.test', pw);
  const landlordAAuth = await loginAs('test.landlord.a@safestay.test', pw);
  const landlordBAuth = await loginAs('test.landlord.b@safestay.test', pw);
  const tenantAAuth = await loginAs('test.tenant.a@safestay.test', pw);
  const tenantBAuth = await loginAs('test.tenant.b@safestay.test', pw);

  console.log(`\nRunning SafeStay A1-D3 Regression Suite on ${baseUrl}\n`);

  // =========================================================================
  // C1: MANDATORY COST + VOUCHER MATH & UNIT BOUNDARIES
  // =========================================================================
  await test('C1: Mandatory Section 5.6 cost & voucher example + 0 kWh + 90k/person water + independent vehicles + missing fees', async () => {
    // Mandatory Section 5.6 case:
    // Rent 3,000,000, 15% max 300,000, fixed fee 150,000/month, deposit 3,000,000
    const roomC1 = {
      GiaThue: 3000000,
      TienCoc: 3000000,
      GiaDien: 4000,
      DonViDien: 'THEO_KWH',
      GiaNuoc: 90000,
      DonViNuoc: 'THEO_NGUOI',
      PhiDichVu: 150000,
      DonViPhiDichVu: 'THEO_PHONG',
      PhiGuiXe: 0,
      DonViGuiXe: 'MIEN_PHI',
    };
    const voucherC1 = { LoaiGiam: 'PHAN_TRAM', GiaTriGiam: 15, GiamToiDa: 300000 };

    // Test with 0 kWh & 1 occupant & water 0 (separate)
    const exact56 = calculateMonthlyCost(
      { ...roomC1, DonViNuoc: 'THEO_M3', GiaNuoc: 28000 },
      { occupantCount: 1, vehicleCount: 1, estimatedKwh: 0, estimatedM3: 0, voucher: voucherC1 }
    );
    assert.strictEqual(exact56.components.electric.amount, 0, '0 kWh MUST equal 0 đ (never 480,000)');
    assert.strictEqual(exact56.totals.firstMonth.discount, 300000);
    assert.strictEqual(exact56.totals.firstMonth.rentAfterDiscount, 2700000);
    assert.strictEqual(exact56.totals.firstMonth.withFixedFees, 2850000);
    assert.strictEqual(exact56.totals.firstMonth.moveInCashWithDepositExclMetered, 5850000);
    assert.strictEqual(exact56.totals.subsequentMonth.withFixedFees, 3150000);

    // Water 90,000 đ/person * 2 people = 180,000 đ regardless of m3 slider; per-room service NOT multiplied by 2!
    const twoPeopleM1 = calculateMonthlyCost(roomC1, { occupantCount: 2, vehicleCount: 1, estimatedKwh: 0, estimatedM3: 1 });
    const twoPeopleM5 = calculateMonthlyCost(roomC1, { occupantCount: 2, vehicleCount: 1, estimatedKwh: 0, estimatedM3: 5 });
    assert.strictEqual(twoPeopleM1.components.water.amount, 180000);
    assert.strictEqual(twoPeopleM5.components.water.amount, 180000);
    assert.strictEqual(twoPeopleM1.components.service.amount, 150000, 'Per-room fee must not multiply by occupants');

    // Vehicle count strictly independent of occupants
    const parkingRoom = { ...roomC1, PhiGuiXe: 100000, DonViGuiXe: 'THEO_XE' };
    const twoPeopleZeroCar = calculateMonthlyCost(parkingRoom, { occupantCount: 2, vehicleCount: 0, estimatedKwh: 0 });
    const onePersonTwoCars = calculateMonthlyCost(parkingRoom, { occupantCount: 1, vehicleCount: 2, estimatedKwh: 0 });
    assert.strictEqual(twoPeopleZeroCar.components.parking.amount, 0);
    assert.strictEqual(onePersonTwoCars.components.parking.amount, 200000);

    // Missing fees must be flagged and NOT silently 0
    const legacyRoom = { GiaThue: 2500000, GiaDien: null, DonViDien: 'CHUA_RO', GiaNuoc: null, DonViNuoc: 'CHUA_RO', PhiDichVu: null, DonViPhiDichVu: 'CHUA_RO', PhiGuiXe: null, DonViGuiXe: 'CHUA_RO' };
    const legacyCalc = calculateMonthlyCost(legacyRoom, { occupantCount: 1 });
    assert.strictEqual(legacyCalc.hasMissingFees, true);
    assert.strictEqual(legacyCalc.components.water.amount, null);
    assert.ok(legacyCalc.missingFees.length === 4);

    // Reject invalid voucher params
    assert.throws(() => calculateVoucherDiscount(3000000, { LoaiGiam: 'PHAN_TRAM', GiaTriGiam: 120 }));
    assert.throws(() => calculateVoucherDiscount(3000000, { LoaiGiam: 'SO_TIEN', GiaTriGiam: -50000 }));
  });

  // =========================================================================
  // ITEM 4 TIMEZONE: UTC SERVER VS ASIA/HO_CHI_MINH CLIENT
  // =========================================================================
  await test('Item 4: Appointment date/time parsing safe when server runs UTC vs Hanoi client', async () => {
    const fixedNowUtc = new Date('2026-12-02T01:00:00Z'); // 08:00 VN
    const okSlot = parseVietnamDateTime('2026-12-02', '10:30', fixedNowUtc);
    assert.strictEqual(okSlot.valid, true);
    assert.strictEqual(okSlot.utcDate.toISOString(), '2026-12-02T03:30:00.000Z');

    const tooSoon = parseVietnamDateTime('2026-12-02', '09:00', fixedNowUtc); // only 1h lead
    assert.strictEqual(tooSoon.valid, false);

    const tooEarly = parseVietnamDateTime('2026-12-03', '06:30', fixedNowUtc);
    assert.strictEqual(tooEarly.valid, false);

    const tooLate = parseVietnamDateTime('2026-12-03', '21:30', fixedNowUtc);
    assert.strictEqual(tooLate.valid, false);

    const tooFar = parseVietnamDateTime('2026-12-25', '10:00', fixedNowUtc); // >14d
    assert.strictEqual(tooFar.valid, false);
  });

  // =========================================================================
  // ITEM 7 NLP: "2tr5", "3 triệu cả phí" vs "3 triệu tiền nhà", HaUI CS2
  // =========================================================================
  await test('Item 7: Vietnamese NLP parsing ("2tr5", "3 triệu cả phí" vs "tiền nhà", HaUI CS2)', async () => {
    assert.strictEqual(parseVietnameseBudget('phòng khoảng 2tr5 gần trường').amount, 2500000);
    assert.strictEqual(parseVietnameseBudget('2 triệu rưỡi').amount, 2500000);

    const qAllIn = parseUserQuery('Tìm phòng 3 triệu cả phí gần HaUI cơ sở 2 Tây Tựu');
    assert.strictEqual(qAllIn.maxBudget, 3000000);
    assert.strictEqual(qAllIn.budgetType, 'total_with_fees');
    assert.strictEqual(qAllIn.universityCode, 'HaUI_CS2', 'HaUI CS2 must NEVER be overridden to HaUI_CS1');

    const qRentOnly = parseUserQuery('Tìm phòng 3 triệu tiền nhà gần HaUI');
    assert.strictEqual(qRentOnly.maxBudget, 3000000);
    assert.strictEqual(qRentOnly.budgetType, 'base_rent');
    assert.strictEqual(qRentOnly.universityCode, 'HaUI_CS1');

    const qCompare = parseUserQuery('So sánh phòng số 1 và số 2');
    assert.strictEqual(qCompare.intent, 'COMPARE');
    assert.deepStrictEqual(qCompare.roomIds, [1, 2]);
  });

  // =========================================================================
  // SECTION 6: MOCK LLM CONTRACT TESTS (Gemini & OpenAI: 200, 401, 429, Timeout)
  // =========================================================================
  await test('D1 Contract: LlmAdapter Gemini & OpenAI mock HTTP server (200, 401, 429, timeout)', async () => {
    let mockMode = 'ok';
    const mockServer = http.createServer((req, res) => {
      if (mockMode === 'timeout') {
        // Hold open past client timeout
        setTimeout(() => {
          if (!res.writableEnded) {
            res.writeHead(200);
            res.end('{}');
          }
        }, 1500);
        return;
      }
      if (mockMode === '401') {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: { message: 'Invalid API key' } }));
        return;
      }
      if (mockMode === '429') {
        res.writeHead(429, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: { message: 'Rate limited' } }));
        return;
      }

      if (req.url.includes(':generateContent')) {
        assert.ok(req.headers['x-goog-api-key'], 'Gemini key must be in header, not URL');
        assert.ok(!req.url.includes('key='), 'Gemini key must NOT appear in URL');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Gemini mock reply OK' }] } }] }));
      } else if (req.url.includes('/v1/chat/completions')) {
        assert.ok((req.headers.authorization || '').startsWith('Bearer '), 'OpenAI Bearer header required');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ choices: [{ message: { content: 'OpenAI mock reply OK' } }] }));
      } else {
        res.writeHead(404);
        res.end();
      }
    });

    await new Promise((resolve) => mockServer.listen(0, '127.0.0.1', resolve));
    const mockUrl = `http://127.0.0.1:${mockServer.address().port}`;

    try {
      // 1. Gemini 200
      mockMode = 'ok';
      const gOk = await generateChatCompletion({
        systemPrompt: 'sys',
        userMessage: 'hi',
        configOverride: { provider: 'gemini', geminiApiKey: 'fake-key', geminiBaseUrl: mockUrl, timeoutMs: 1000 },
      });
      assert.strictEqual(gOk.ok, true);
      assert.strictEqual(gOk.text, 'Gemini mock reply OK');

      // 2. OpenAI 200
      const oOk = await generateChatCompletion({
        systemPrompt: 'sys',
        userMessage: 'hi',
        configOverride: { provider: 'openai', openaiApiKey: 'fake-key', openaiBaseUrl: mockUrl, timeoutMs: 1000 },
      });
      assert.strictEqual(oOk.ok, true);
      assert.strictEqual(oOk.text, 'OpenAI mock reply OK');

      // 3. 401 Auth Error
      mockMode = '401';
      const g401 = await generateChatCompletion({
        systemPrompt: 'sys',
        userMessage: 'hi',
        configOverride: { provider: 'gemini', geminiApiKey: 'bad', geminiBaseUrl: mockUrl, timeoutMs: 1000 },
      });
      assert.strictEqual(g401.ok, false);
      assert.strictEqual(g401.errorCode, 'AUTH_ERROR');

      // 4. 429 Rate Limit
      mockMode = '429';
      const o429 = await generateChatCompletion({
        systemPrompt: 'sys',
        userMessage: 'hi',
        configOverride: { provider: 'openai', openaiApiKey: 'rate', openaiBaseUrl: mockUrl, timeoutMs: 1000 },
      });
      assert.strictEqual(o429.ok, false);
      assert.strictEqual(o429.errorCode, 'RATE_LIMIT');

      // 5. Real HTTP Timeout via AbortController
      mockMode = 'timeout';
      const oTimeout = await generateChatCompletion({
        systemPrompt: 'sys',
        userMessage: 'hi',
        configOverride: { provider: 'openai', openaiApiKey: 'slow', openaiBaseUrl: mockUrl, timeoutMs: 500 },
      });
      assert.strictEqual(oTimeout.ok, false);
      assert.strictEqual(oTimeout.errorCode, 'TIMEOUT');
    } finally {
      mockServer.close();
    }
  });

  // =========================================================================
  // A1: SINGLE LOGIN DOOR & STRICT 3-ROLE RBAC
  // =========================================================================
  await test('A1: Strict RBAC boundaries (Admin blocked from /landlord, Landlord/Tenant blocked from /admin)', async () => {
    const adminOnLandlord = await apiReq('/api/landlord/listings', { token: adminAuth.token });
    assert.strictEqual(adminOnLandlord.status, 403, 'Admin MUST NOT access /api/landlord/*');

    const landlordOnAdmin = await apiReq('/api/admin/listings', { token: landlordAAuth.token });
    assert.strictEqual(landlordOnAdmin.status, 403);

    const tenantOnLandlord = await apiReq('/api/landlord/listings', { token: tenantAAuth.token });
    assert.strictEqual(tenantOnLandlord.status, 403);

    const tenantOnAdmin = await apiReq('/api/admin/statistics', { token: tenantAAuth.token });
    assert.strictEqual(tenantOnAdmin.status, 403);

    const unauth = await apiReq('/api/auth/me');
    assert.strictEqual(unauth.status, 401);
  });

  // =========================================================================
  // A2: PUBLIC REGISTRATION, HASHED OTP, LANDLORD UPGRADE, LOCKED SESSION & PASSWORD RESET
  // =========================================================================
  await test('A2: Public signup forces SINHVIEN, OTP hashed in DB, landlord upgrade preserves history, locked account blocked', async () => {
    const uniqEmail = `reg.${Date.now()}@safestay.test`;
    const uniqPhone = `09${String(Date.now()).slice(-8)}`;
    const reg = await apiReq('/api/auth/register', {
      method: 'POST',
      body: {
        hoTen: 'Nguyễn Minh Quân',
        email: uniqEmail,
        soDienThoai: uniqPhone,
        matKhau: 'Pass1234!',
        vaiTro: 'QUANTRIVIEN', // Attempt self-escalation -> must be ignored!
      },
    });
    assert.strictEqual(reg.status, 201);

    // Fetch OTP via test-only capture & verify MAOTP table stores HASH (not plaintext!)
    const otpCap = await apiReq(`/api/auth/_test/last-otp?email=${encodeURIComponent(uniqEmail)}`);
    assert.strictEqual(otpCap.status, 200);
    const plainOtp = otpCap.data.otpCode;

    const pool = await getPool();
    const dbOtpRow = await pool.request().input('email', sql.VarChar, uniqEmail).query('SELECT TOP 1 MaOTP FROM MAOTP WHERE Email = @email ORDER BY NgayTao DESC');
    assert.notStrictEqual(dbOtpRow.recordset[0].MaOTP, plainOtp, 'OTP MUST be stored hashed, never plaintext!');
    assert.strictEqual(dbOtpRow.recordset[0].MaOTP.length, 64);

    // Verify OTP
    const ver = await apiReq('/api/auth/verify-otp', {
      method: 'POST',
      body: { email: uniqEmail, otpCode: plainOtp },
    });
    assert.strictEqual(ver.status, 200);
    assert.strictEqual(ver.data.user.VaiTro, 'SINHVIEN', 'Public signup must always assign SINHVIEN');
    const newUserId = ver.data.user.MaNguoiDung;
    createdIds.users.push(newUserId);
    const oldSessionToken = ver.data.token;

    // Save a favorite room BEFORE becoming landlord (history preservation check)
    await apiReq('/api/rooms/1/favorite', { method: 'POST', token: oldSessionToken });

    // Submit "Đăng phòng cho thuê" landlord request
    const upReq = await apiReq('/api/auth/request-landlord', {
      method: 'POST',
      token: oldSessionToken,
      body: { soCCCD: '001201001234', soDienThoaiLienHe: '0911223344', diaChiNhaTro: 'Ngõ 48 Phố Nhổn' },
    });
    assert.strictEqual(upReq.status, 201);

    // Admin approves upgrade
    const appr = await apiReq(`/api/admin/landlord-requests/${upReq.data.request.MaYeuCau}`, {
      method: 'PUT',
      token: adminAuth.token,
      body: { action: 'APPROVE' },
    });
    assert.strictEqual(appr.status, 200);

    // Existing session immediately reflects upgraded live DB role AND preserves saved history!
    const meAfter = await apiReq('/api/auth/me', { token: oldSessionToken });
    assert.strictEqual(meAfter.data.user.VaiTro, 'CHUTRO');
    const favsAfter = await apiReq('/api/rooms/favorites/my', { token: oldSessionToken });
    assert.ok(favsAfter.data.rooms.some((r) => r.MaTin === 1), 'Saved room history must be preserved after role upgrade');

    // Lock account -> existing valid JWT immediately blocked with 403!
    await apiReq(`/api/admin/users/${newUserId}/status`, {
      method: 'PUT',
      token: adminAuth.token,
      body: { status: 'KHOA', reason: 'Kiểm thử khóa tài khoản' },
    });
    const blockedAfterLock = await apiReq('/api/auth/me', { token: oldSessionToken });
    assert.strictEqual(blockedAfterLock.status, 403, 'Locked user session MUST be rejected immediately');

    // Unlock and verify Forgot + Reset password flow
    await apiReq(`/api/admin/users/${newUserId}/status`, {
      method: 'PUT',
      token: adminAuth.token,
      body: { status: 'HOAT_DONG', reason: 'Mở lại kiểm thử reset mật khẩu' },
    });
    const forgotRes = await apiReq('/api/auth/forgot-password', { method: 'POST', body: { email: uniqEmail } });
    assert.strictEqual(forgotRes.status, 200);
    const resetOtpCap = await apiReq(`/api/auth/_test/last-otp?email=${encodeURIComponent(uniqEmail)}`);
    const resetRes = await apiReq('/api/auth/reset-password', {
      method: 'POST',
      body: { email: uniqEmail, otpCode: resetOtpCap.data.otpCode, matKhauMoi: 'NewPass@2026!' },
    });
    assert.strictEqual(resetRes.status, 200);
    const relogin = await loginAs(uniqEmail, 'NewPass@2026!');
    assert.strictEqual(relogin.user.VaiTro, 'CHUTRO');
  });

  // =========================================================================
  // B1 & B2: LISTING LIFECYCLE, VISIBILITY CONSISTENCY, BOOKING & REVIEW PROOF
  // =========================================================================
  let testRoomId = null;
  await test('B1: Draft missing photos -> reject <3 photos -> submit -> hidden -> reject w/ reason -> approve -> out-of-stock consistency', async () => {
    // 1. Draft missing photos succeeds
    const draft = await apiReq('/api/landlord/listings', {
      method: 'POST',
      token: landlordAAuth.token,
      body: {
        tieuDe: 'Phòng thử nghiệm quy trình B1 gần HaUI',
        diaChiChiTiet: 'Ngõ 99 Minh Khai, Bắc Từ Liêm',
        giaThue: 3000000,
        tienCoc: 3000000,
        giaDien: 3800,
        donViDien: 'THEO_KWH',
        giaNuoc: 90000,
        donViNuoc: 'THEO_NGUOI',
        phiDichVu: 150000,
        donViPhiDichVu: 'THEO_PHONG',
        phiGuiXe: 0,
        donViGuiXe: 'MIEN_PHI',
        dienTich: 24,
        viDo: 21.0545,
        kinhDo: 105.734,
        trangThai: 'NHAP',
        hinhAnhUrls: [],
      },
    });
    assert.strictEqual(draft.status, 201);
    testRoomId = draft.data.maTin;
    createdIds.rooms.push(testRoomId);

    // Draft MUST be hidden (404) from guests and NOT increment LuotXem!
    const guestDraft = await apiReq(`/api/rooms/${testRoomId}`);
    assert.strictEqual(guestDraft.status, 404);
    const pool = await getPool();
    const viewsCheck = await pool.request().input('id', sql.Int, testRoomId).query('SELECT LuotXem FROM TINDANG WHERE MaTin = @id');
    assert.strictEqual(viewsCheck.recordset[0].LuotXem, 0, 'Hidden listing must NEVER increment LuotXem');

    // Trying to submit with <3 photos MUST fail
    const badSubmit = await apiReq(`/api/landlord/listings/${testRoomId}/status`, {
      method: 'PUT',
      token: landlordAAuth.token,
      body: { status: 'CHO_DUYET' },
    });
    assert.strictEqual(badSubmit.status, 400);

    // Landlord MUST NOT self-approve DA_DUYET
    const selfApprove = await apiReq(`/api/landlord/listings/${testRoomId}/status`, {
      method: 'PUT',
      token: landlordAAuth.token,
      body: { status: 'DA_DUYET' },
    });
    assert.strictEqual(selfApprove.status, 403);

    // Edit with 3 images & submit CHO_DUYET
    const submitOk = await apiReq(`/api/landlord/listings/${testRoomId}`, {
      method: 'PUT',
      token: landlordAAuth.token,
      body: {
        tieuDe: 'Phòng thử nghiệm quy trình B1 gần HaUI',
        diaChiChiTiet: 'Ngõ 99 Minh Khai, Bắc Từ Liêm',
        giaThue: 3000000,
        tienCoc: 3000000,
        giaDien: 3800,
        donViDien: 'THEO_KWH',
        giaNuoc: 90000,
        donViNuoc: 'THEO_NGUOI',
        phiDichVu: 150000,
        donViPhiDichVu: 'THEO_PHONG',
        phiGuiXe: 0,
        donViGuiXe: 'MIEN_PHI',
        dienTich: 24,
        trangThai: 'CHO_DUYET',
        hinhAnhUrls: ['/uploads/a.jpg', '/uploads/b.jpg', '/uploads/c.jpg'],
      },
    });
    assert.strictEqual(submitOk.status, 200);

    // Admin rejects with reason -> still hidden
    const rej = await apiReq(`/api/admin/listings/${testRoomId}/moderate`, {
      method: 'PUT',
      token: adminAuth.token,
      body: { action: 'REJECT', reason: 'Cần bổ sung mô tả PCCC' },
    });
    assert.strictEqual(rej.status, 200);
    assert.strictEqual((await apiReq(`/api/rooms/${testRoomId}`)).status, 404);

    // Admin approves -> now visible everywhere
    const appRes = await apiReq(`/api/admin/listings/${testRoomId}/moderate`, {
      method: 'PUT',
      token: adminAuth.token,
      body: { action: 'APPROVE' },
    });
    assert.strictEqual(appRes.status, 200);
    assert.strictEqual((await apiReq(`/api/rooms/${testRoomId}`)).status, 200);

    // Mark out of stock -> hidden from search, compare, map, and blocked from new appointments!
    const oos = await apiReq(`/api/landlord/listings/${testRoomId}/availability`, {
      method: 'PATCH',
      token: landlordAAuth.token,
      body: { phongTrong: false },
    });
    assert.strictEqual(oos.status, 200);

    const searchAfterOos = await apiReq('/api/rooms?keyword=quy trình B1');
    assert.strictEqual(searchAfterOos.data.data.some((r) => r.MaTin === testRoomId), false);

    const cmpAfterOos = await apiReq(`/api/rooms/compare?ids=1,${testRoomId}`);
    assert.strictEqual(cmpAfterOos.data.rooms.length, 1);
    assert.strictEqual(cmpAfterOos.data.unavailableIds.length, 1);

    const slot = getNextVietnamSlot(2, '10:00');
    const bookOos = await apiReq('/api/appointments', {
      method: 'POST',
      token: tenantAAuth.token,
      body: { maTin: testRoomId, ngayXem: slot.date, gioXem: slot.time, soDienThoaiLienHe: '0900000004' },
    });
    assert.strictEqual(bookOos.status, 409, 'Must block appointment on out-of-stock listing');

    // Re-open availability for subsequent tests
    await apiReq(`/api/landlord/listings/${testRoomId}/availability`, {
      method: 'PATCH',
      token: landlordAAuth.token,
      body: { phongTrong: true },
    });
  });

  await test('B2: Appointment propose-new-time -> accept -> complete & canceled booking cannot review', async () => {
    const slot1 = getNextVietnamSlot(2, '09:00');
    const b1 = await apiReq('/api/appointments', {
      method: 'POST',
      token: tenantAAuth.token,
      body: { maTin: testRoomId, ngayXem: slot1.date, gioXem: slot1.time, soDienThoaiLienHe: '0900000004' },
    });
    assert.strictEqual(b1.status, 201);
    const appt1Id = b1.data.appointment.MaLich;
    createdIds.appointments.push(appt1Id);

    // Duplicate booking blocked
    const dup = await apiReq('/api/appointments', {
      method: 'POST',
      token: tenantAAuth.token,
      body: { maTin: testRoomId, ngayXem: slot1.date, gioXem: '14:00', soDienThoaiLienHe: '0900000004' },
    });
    assert.strictEqual(dup.status, 409);

    // Landlord proposes new time
    const slot2 = getNextVietnamSlot(3, '15:00');
    const prop = await apiReq(`/api/appointments/${appt1Id}/status`, {
      method: 'PUT',
      token: landlordAAuth.token,
      body: { status: 'DE_XUAT_GIO_KHAC', ngayDeXuatMoi: slot2.date, gioDeXuatMoi: slot2.time, reason: 'Chiều tiện hơn' },
    });
    assert.strictEqual(prop.status, 200);

    // Tenant accepts new time -> DA_XAC_NHAN
    const acc = await apiReq(`/api/appointments/${appt1Id}/status`, {
      method: 'PUT',
      token: tenantAAuth.token,
      body: { status: 'CHAP_NHAN_GIO_MOI' },
    });
    assert.strictEqual(acc.status, 200);
    assert.strictEqual(acc.data.status, 'DA_XAC_NHAN');

    // Landlord marks completed -> grants "Đã xem phòng" review proof
    const comp = await apiReq(`/api/appointments/${appt1Id}/status`, {
      method: 'PUT',
      token: landlordAAuth.token,
      body: { status: 'DA_HOAN_THANH' },
    });
    assert.strictEqual(comp.status, 200);

    const revOk = await apiReq(`/api/rooms/${testRoomId}/reviews`, {
      method: 'POST',
      token: tenantAAuth.token,
      body: { soSao: 5, binhLuan: 'Đã qua xem thực tế, phòng đúng mô tả.' },
    });
    assert.strictEqual(revOk.status, 201);
    assert.strictEqual(revOk.data.proofLabel, 'Đã xem phòng');

    // Tenant B books and CANCELS -> MUST NOT be able to submit review!
    const slotB = getNextVietnamSlot(4, '11:00');
    const b2 = await apiReq('/api/appointments', {
      method: 'POST',
      token: tenantBAuth.token,
      body: { maTin: testRoomId, ngayXem: slotB.date, gioXem: slotB.time, soDienThoaiLienHe: '0900000005' },
    });
    assert.strictEqual(b2.status, 201);
    createdIds.appointments.push(b2.data.appointment.MaLich);
    await apiReq(`/api/appointments/${b2.data.appointment.MaLich}/status`, {
      method: 'PUT',
      token: tenantBAuth.token,
      body: { status: 'DA_HUY' },
    });
    const revCanceled = await apiReq(`/api/rooms/${testRoomId}/reviews`, {
      method: 'POST',
      token: tenantBAuth.token,
      body: { soSao: 1, binhLuan: 'Hủy lịch nhưng thử đánh giá' },
    });
    assert.strictEqual(revCanceled.status, 403, 'Canceled booking must NEVER grant review rights');
  });

  // =========================================================================
  // C2, C3, C4: FULL VOUCHER LIFECYCLE, RACE CONDITION, IDEMPOTENCY, DUAL CONFIRM & DISPUTE
  // =========================================================================
  let campRaceId = null;
  let campDualId = null;
  let claimedForIdor = null;

  await test('C2 & C3: Race for last slot, idempotent double-click, double expiry job = 1 refund, never negative', async () => {
    const code = `RACE_${Date.now().toString().slice(-5)}`;
    const now = new Date();
    const createRes = await apiReq('/api/vouchers/campaigns', {
      method: 'POST',
      token: landlordAAuth.token,
      body: {
        maCode: code,
        tenUuDai: 'Test 1 suất cuối',
        loaiGiam: 'PHAN_TRAM',
        giaTriGiam: 15,
        giamToiDa: 300000,
        tongSoSuat: 1,
        thoiGianGiuGio: 24,
        batDauLuc: new Date(now.getTime() - 60000).toISOString(),
        ketThucLuc: new Date(now.getTime() + 7 * 24 * 3600 * 1000).toISOString(),
        roomIds: [testRoomId],
      },
    });
    assert.strictEqual(createRes.status, 201);
    campRaceId = createRes.data.campaign.MaUuDai;
    createdIds.campaigns.push(campRaceId);

    // Unapproved campaign cannot be claimed
    const beforeApprove = await apiReq('/api/vouchers/claim', {
      method: 'POST',
      token: tenantAAuth.token,
      body: { maTin: testRoomId, maUuDai: campRaceId },
    });
    assert.strictEqual(beforeApprove.status, 409);

    // Admin approves
    await apiReq(`/api/vouchers/admin/campaigns/${campRaceId}/status`, {
      method: 'PUT',
      token: adminAuth.token,
      body: { status: 'DANG_HOAT_DONG', reason: 'Duyệt test C3' },
    });

    // Wrong room rejected
    const wrongRoom = await apiReq('/api/vouchers/claim', {
      method: 'POST',
      token: tenantAAuth.token,
      body: { maTin: 1, maUuDai: campRaceId },
    });
    assert.strictEqual(wrongRoom.status, 400);

    // CONCURRENT RACE: Tenant A & Tenant B fight for the ONLY slot!
    const [rA, rB] = await Promise.all([
      apiReq('/api/vouchers/claim', {
        method: 'POST',
        token: tenantAAuth.token,
        body: { maTin: testRoomId, maUuDai: campRaceId, idempotencyKey: `idem-a-${code}` },
      }),
      apiReq('/api/vouchers/claim', {
        method: 'POST',
        token: tenantBAuth.token,
        body: { maTin: testRoomId, maUuDai: campRaceId, idempotencyKey: `idem-b-${code}` },
      }),
    ]);

    const winners = [rA, rB].filter((r) => r.status === 201);
    const losers = [rA, rB].filter((r) => r.status === 409);
    assert.strictEqual(winners.length, 1, `Expected exactly 1 winner, got ${winners.length}`);
    assert.strictEqual(losers.length, 1, `Expected exactly 1 loser, got ${losers.length}`);

    const winnerToken = rA.status === 201 ? tenantAAuth.token : tenantBAuth.token;
    const winnerIdem = rA.status === 201 ? `idem-a-${code}` : `idem-b-${code}`;
    const winnerClaim = winners[0].data.claim;
    createdIds.claims.push(winnerClaim.MaYeuCau);

    // Winner double-clicks with same idempotencyKey -> returns SAME claim, slot count stays 1!
    const replay = await apiReq('/api/vouchers/claim', {
      method: 'POST',
      token: winnerToken,
      body: { maTin: testRoomId, maUuDai: campRaceId, idempotencyKey: winnerIdem },
    });
    assert.strictEqual(replay.status, 200);
    assert.strictEqual(replay.data.claim.MaThamChieu, winnerClaim.MaThamChieu);

    // Winner tries claiming a second time with new key -> blocked!
    const secondTry = await apiReq('/api/vouchers/claim', {
      method: 'POST',
      token: winnerToken,
      body: { maTin: testRoomId, maUuDai: campRaceId, idempotencyKey: `second-${code}` },
    });
    assert.strictEqual(secondTry.status, 409);

    // Simulate hold past HetHanGiuLuc and run expiry job TWICE -> exactly 1 refund, slot = 0 (never negative!)
    const pool = await getPool();
    await pool
      .request()
      .input('id', sql.Int, winnerClaim.MaYeuCau)
      .query("UPDATE YEUCAUUUDAI SET HetHanGiuLuc = DATEADD(minute, -5, SYSUTCDATETIME()) WHERE MaYeuCau = @id");

    const exp1 = await expireOverdueVoucherHolds(null, campRaceId);
    const exp2 = await expireOverdueVoucherHolds(null, campRaceId);
    assert.strictEqual(exp1.expiredCount, 1);
    assert.strictEqual(exp2.expiredCount, 0, 'Second expiry run must NOT double-refund');

    const slotCheck = await pool.request().input('cid', sql.Int, campRaceId).query('SELECT SoSuatDaGiu FROM CHUONGTRINHUUDAI WHERE MaUuDai = @cid');
    assert.strictEqual(slotCheck.recordset[0].SoSuatDaGiu, 0, 'SoSuatDaGiu must return cleanly to 0');

    // Pause campaign -> blocks new claims
    await apiReq(`/api/vouchers/admin/campaigns/${campRaceId}/status`, {
      method: 'PUT',
      token: adminAuth.token,
      body: { status: 'TAM_DUNG', reason: 'Tạm dừng kiểm thử C2' },
    });
    const pausedTry = await apiReq('/api/vouchers/claim', {
      method: 'POST',
      token: tenantAAuth.token,
      body: { maTin: testRoomId, maUuDai: campRaceId },
    });
    assert.strictEqual(pausedTry.status, 409);
  });

  await test('C4: Dual confirmation, price change preserves frozen snapshot, admin cannot impersonate, dispute workflow', async () => {
    const code = `DUAL_${Date.now().toString().slice(-5)}`;
    const now = new Date();
    const cRes = await apiReq('/api/vouchers/campaigns', {
      method: 'POST',
      token: landlordAAuth.token,
      body: {
        maCode: code,
        tenUuDai: 'Test đối chiếu hai bên',
        loaiGiam: 'PHAN_TRAM',
        giaTriGiam: 15,
        giamToiDa: 300000,
        tongSoSuat: 5,
        thoiGianGiuGio: 24,
        batDauLuc: new Date(now.getTime() - 60000).toISOString(),
        ketThucLuc: new Date(now.getTime() + 7 * 24 * 3600 * 1000).toISOString(),
        roomIds: [testRoomId],
      },
    });
    campDualId = cRes.data.campaign.MaUuDai;
    createdIds.campaigns.push(campDualId);

    await apiReq(`/api/vouchers/admin/campaigns/${campDualId}/status`, {
      method: 'PUT',
      token: adminAuth.token,
      body: { status: 'DANG_HOAT_DONG', reason: 'Duyệt test C4' },
    });

    // Tenant A claims -> frozen discount 300,000 on 3,000,000 rent
    const clA = await apiReq('/api/vouchers/claim', {
      method: 'POST',
      token: tenantAAuth.token,
      body: { maTin: testRoomId, maUuDai: campDualId },
    });
    assert.strictEqual(clA.status, 201);
    const claimA = clA.data.claim;
    claimedForIdor = claimA;
    createdIds.claims.push(claimA.MaYeuCau);
    assert.strictEqual(claimA.GiaThueGoc, 3000000);
    assert.strictEqual(claimA.SoTienGiam, 300000);
    assert.strictEqual(claimA.GiaThueThangDau, 2700000);

    // Admin CANNOT impersonate tenant/landlord to confirm!
    const adminConfirm = await apiReq(`/api/vouchers/claims/${claimA.MaYeuCau}/confirm`, {
      method: 'POST',
      token: adminAuth.token,
      body: { phienBanSoTien: 1, soTienGiamXacNhan: 300000 },
    });
    assert.strictEqual(adminConfirm.status, 403);

    // Landlord A confirms first -> CHO_DOI_SOAT (NOT DA_DUNG yet!)
    const lc = await apiReq(`/api/vouchers/claims/${claimA.MaYeuCau}/confirm`, {
      method: 'POST',
      token: landlordAAuth.token,
      body: { phienBanSoTien: 1, soTienGiamXacNhan: 300000 },
    });
    assert.strictEqual(lc.status, 200);
    assert.strictEqual(lc.data.claim.TrangThai, 'CHO_DOI_SOAT');

    // Listing price changes to 3,500,000 -> existing frozen snapshot MUST remain 3,000,000 / 300,000!
    const pool = await getPool();
    await pool.request().input('id', sql.Int, testRoomId).query('UPDATE TINDANG SET GiaThue = 3500000 WHERE MaTin = @id');

    // Tenant A confirms matching amount & version -> DA_DUNG!
    const tc = await apiReq(`/api/vouchers/claims/${claimA.MaYeuCau}/confirm`, {
      method: 'POST',
      token: tenantAAuth.token,
      body: { phienBanSoTien: 1, soTienGiamXacNhan: 300000 },
    });
    assert.strictEqual(tc.status, 200);
    assert.strictEqual(tc.data.claim.TrangThai, 'DA_DUNG');
    assert.strictEqual(tc.data.claim.GiaThueGoc, 3000000, 'Frozen snapshot must NOT mutate when listing price changes');

    // Tenant B claims & opens dispute ("Số tiền chưa đúng") -> Admin resolves with note
    const clB = await apiReq('/api/vouchers/claim', {
      method: 'POST',
      token: tenantBAuth.token,
      body: { maTin: testRoomId, maUuDai: campDualId },
    });
    assert.strictEqual(clB.status, 201);
    const claimB = clB.data.claim;
    createdIds.claims.push(claimB.MaYeuCau);

    const disp = await apiReq(`/api/vouchers/claims/${claimB.MaYeuCau}/dispute`, {
      method: 'POST',
      token: tenantBAuth.token,
      body: { lyDo: 'Chủ trọ chỉ trừ 100.000 đ thay vì 300.000 đ' },
    });
    assert.strictEqual(disp.status, 200);

    const resolved = await apiReq(`/api/vouchers/admin/claims/${claimB.MaYeuCau}/resolve`, {
      method: 'PUT',
      token: adminAuth.token,
      body: { resolution: 'DA_HUY', note: 'Hai bên không ký thuê, hủy phiếu và hoàn suất.' },
    });
    assert.strictEqual(resolved.status, 200);
  });

  // =========================================================================
  // C5: CROSS-LANDLORD, CROSS-TENANT IDOR & SOCKET.IO AUTH / MEMBERSHIP
  // =========================================================================
  await test('C5: Cross-owner IDOR blocked on REST & Socket.IO (unauthorized join/send/spoofed senderId rejected)', async () => {
    // Landlord B tries to toggle Landlord A's room -> 403
    const bToggleA = await apiReq(`/api/landlord/listings/${testRoomId}/availability`, {
      method: 'PATCH',
      token: landlordBAuth.token,
      body: { phongTrong: false },
    });
    assert.strictEqual(bToggleA.status, 403);

    // Tenant B tries to read Tenant A's voucher receipt -> 403
    const bReadA = await apiReq(`/api/vouchers/claims/${claimedForIdor.MaYeuCau}`, {
      token: tenantBAuth.token,
    });
    assert.strictEqual(bReadA.status, 403);

    // Tenant A starts direct conversation with Landlord A
    const startConv = await apiReq('/api/messages/start', {
      method: 'POST',
      token: tenantAAuth.token,
      body: { maTin: testRoomId, initialMessage: 'Em muốn hỏi thêm về phòng.' },
    });
    assert.strictEqual(startConv.status, 201);
    const convId = startConv.data.conversationId;
    createdIds.conversations.push(convId);

    // Tenant B tries REST read on Tenant A's conversation -> 403
    const bRestConv = await apiReq(`/api/messages/conversations/${convId}`, { token: tenantBAuth.token });
    assert.strictEqual(bRestConv.status, 403);

    // Unauthenticated Socket.IO connection rejected!
    await new Promise((resolve, reject) => {
      const unauthSock = ClientIO(baseUrl, { transports: ['websocket'], reconnection: false });
      unauthSock.on('connect', () => {
        unauthSock.disconnect();
        reject(new Error('Unauthenticated socket should have been rejected'));
      });
      unauthSock.on('connect_error', () => {
        unauthSock.disconnect();
        resolve();
      });
    });

    // Authenticated Tenant B tries to join & send (with spoofed senderId = Tenant A) into Tenant A's conversation -> 403!
    await new Promise((resolve, reject) => {
      const sockB = ClientIO(baseUrl, {
        auth: { token: tenantBAuth.token },
        transports: ['websocket'],
        reconnection: false,
      });
      sockB.on('connect', () => {
        sockB.emit('join_conversation', { conversationId: convId }, (joinAck) => {
          if (joinAck?.code !== 403) {
            sockB.disconnect();
            return reject(new Error(`Expected 403 on unauthorized join, got ${JSON.stringify(joinAck)}`));
          }
          sockB.emit(
            'send_message',
            { conversationId: convId, senderId: tenantAAuth.user.MaNguoiDung, content: 'Spoofed message' },
            (sendAck) => {
              sockB.disconnect();
              if (sendAck?.code !== 403) {
                return reject(new Error(`Expected 403 on unauthorized send, got ${JSON.stringify(sendAck)}`));
              }
              resolve();
            }
          );
        });
      });
      sockB.on('connect_error', (e) => reject(e));
    });
  });

  // =========================================================================
  // D1 & D3: CHATBOT GROUNDING, GUEST QUOTA & IDEMPOTENCY, CHAT PRIVACY, ROOMMATE PRIVACY
  // =========================================================================
  await test('D1: Chatbot unknown room, guest quota tracking & retry idempotency (no double-count)', async () => {
    const reqId = `retry-${Date.now()}`;
    const c1 = await apiReq('/api/chatbot/chat', {
      method: 'POST',
      body: { message: 'Cho mình xem thông tin phòng số 999999', requestId: reqId },
    });
    assert.strictEqual(c1.status, 200);
    assert.ok(c1.data.sessionId);
    assert.ok(c1.data.guestToken);
    assert.strictEqual(c1.data.quota.used, 1, 'Guest daily quota MUST actually increment');
    assert.ok(/999999|không tìm thấy/i.test(c1.data.reply), 'Must NOT fabricate room #999999');

    // Retry with same guestToken + requestId -> quota MUST stay 1!
    const c1Retry = await apiReq('/api/chatbot/chat', {
      method: 'POST',
      headers: { 'X-SafeStay-Guest-Token': c1.data.guestToken },
      body: { message: 'Cho mình xem thông tin phòng số 999999', sessionId: c1.data.sessionId, requestId: reqId },
    });
    assert.strictEqual(c1Retry.status, 200);
    assert.strictEqual(c1Retry.data.idempotentReplay, true);
    const qAfter = await apiReq('/api/chatbot/quota', { headers: { 'X-SafeStay-Guest-Token': c1.data.guestToken } });
    assert.strictEqual(qAfter.data.quota.used, 1, 'Retried request must NOT double-count quota');
  });

  await test('D3: Roommate phone hidden before accept -> visible after accept; Chat history isolation & delete', async () => {
    // Create roommate profiles for Tenant A & Tenant B
    await apiReq('/api/roommates/profile', {
      method: 'POST',
      token: tenantAAuth.token,
      body: { khuVucMongMuon: 'Phố Nhổn Minh Khai', nganSachToiDa: 2000000, chiaSeThongTin: 1 },
    });
    await apiReq('/api/roommates/profile', {
      method: 'POST',
      token: tenantBAuth.token,
      body: { khuVucMongMuon: 'Phố Nhổn Minh Khai', nganSachToiDa: 2100000, chiaSeThongTin: 1 },
    });

    // Clean any old invitations between A and B
    const pool = await getPool();
    await pool
      .request()
      .input('a', sql.Int, tenantAAuth.user.MaNguoiDung)
      .input('b', sql.Int, tenantBAuth.user.MaNguoiDung)
      .query('DELETE FROM LOIMOIKETNOI WHERE (NguoiGui = @a AND NguoiNhan = @b) OR (NguoiGui = @b AND NguoiNhan = @a)');

    // Before acceptance -> phone/email MUST be null!
    const mBefore = await apiReq('/api/roommates/matches', { token: tenantAAuth.token });
    const candBBefore = mBefore.data.matches.find((m) => m.MaNguoiDung === tenantBAuth.user.MaNguoiDung);
    assert.ok(candBBefore, 'Tenant B profile should appear in matches');
    assert.strictEqual(candBBefore.SoDienThoai, null, 'Phone MUST be hidden before roommate acceptance');
    assert.strictEqual(candBBefore.Email, null, 'Email MUST be hidden before roommate acceptance');

    // Send & Accept invitation
    const inv = await apiReq('/api/roommates/invitations', {
      method: 'POST',
      token: tenantAAuth.token,
      body: { receiverId: tenantBAuth.user.MaNguoiDung, loiNhan: 'Ở ghép cùng không bạn?' },
    });
    assert.strictEqual(inv.status, 201);
    const invId = inv.data.invitation.MaLoiMoi;
    createdIds.invitations.push(invId);

    const acc = await apiReq(`/api/roommates/invitations/${invId}/respond`, {
      method: 'PUT',
      token: tenantBAuth.token,
      body: { action: 'ACCEPT' },
    });
    assert.strictEqual(acc.status, 200);
    if (acc.data.conversationId) createdIds.conversations.push(acc.data.conversationId);

    // After acceptance -> contact shared cleanly!
    const mAfter = await apiReq('/api/roommates/matches', { token: tenantAAuth.token });
    const candBAfter = mAfter.data.matches.find((m) => m.MaNguoiDung === tenantBAuth.user.MaNguoiDung);
    assert.strictEqual(candBAfter.contactShared, true);
    assert.strictEqual(candBAfter.SoDienThoai, '0900000005');

    // Chat history isolation & deletion
    const chatA = await apiReq('/api/chatbot/chat', {
      method: 'POST',
      token: tenantAAuth.token,
      body: { message: 'Tìm phòng dưới 3 triệu gần HaUI' },
    });
    assert.strictEqual(chatA.status, 200);
    const sidA = chatA.data.sessionId;

    // Tenant B MUST NOT read or delete Tenant A's chat session!
    const bReadChatA = await apiReq(`/api/chatbot/history?sessionId=${encodeURIComponent(sidA)}`, { token: tenantBAuth.token });
    assert.strictEqual(bReadChatA.status, 403);
    const bDelChatA = await apiReq(`/api/chatbot/history?sessionId=${encodeURIComponent(sidA)}`, { method: 'DELETE', token: tenantBAuth.token });
    assert.strictEqual(bDelChatA.status, 403);

    // Tenant A deletes own history -> subsequent read returns 404
    const aDel = await apiReq(`/api/chatbot/history?sessionId=${encodeURIComponent(sidA)}`, { method: 'DELETE', token: tenantAAuth.token });
    assert.strictEqual(aDel.status, 200);
    const aReadDeleted = await apiReq(`/api/chatbot/history?sessionId=${encodeURIComponent(sidA)}`, { token: tenantAAuth.token });
    assert.strictEqual(aReadDeleted.status, 404);
  });

  // =========================================================================
  // A4: MULTI-METHOD LOGIN (PHONE, USERNAME, GOOGLE & FACEBOOK OAUTH) + 3-ROLE REPORT & NOTIFICATION LOOP
  // =========================================================================
  await test('A4: Phone/Username login, Google & Facebook OAuth linking/creation, and 3-role report/notification workflow', async () => {
    // 1. Login by Phone Number (0900000002 -> Landlord A)
    const phoneLogin = await apiReq('/api/auth/login', {
      method: 'POST',
      body: { taiKhoan: '0900000002', matKhau: process.env.TEST_FIXTURE_PASSWORD || 'TestPass@2026!' },
    });
    assert.strictEqual(phoneLogin.status, 200);
    assert.strictEqual(phoneLogin.data.user.VaiTro, 'CHUTRO');

    // 2. Google OAuth Consent + Dev Callback preserves existing CHUTRO role & links GoogleId
    const gConsent = await fetch(`${baseUrl}/api/auth/oauth/google`);
    assert.strictEqual(gConsent.status, 200);
    const gHtml = await gConsent.text();
    const stateMatch = gHtml.match(/name="state"\s+value="([^"]+)"/);
    assert.ok(stateMatch, 'Signed OAuth state must be present');

    const gComplete = await fetch(`${baseUrl}/api/auth/oauth/google/dev-complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        state: stateMatch[1],
        email: 'test.landlord.a@safestay.test',
        hoTen: 'Trần Văn Hùng',
      }),
    });
    assert.strictEqual(gComplete.status, 200);
    const gResultHtml = await gComplete.text();
    const tokenMatch = gResultHtml.match(/oauth_token=([^&"]+)/);
    assert.ok(tokenMatch, 'OAuth completion must issue JWT');
    const oauthJwt = decodeURIComponent(tokenMatch[1]);

    const meOauth = await apiReq('/api/auth/me', { token: oauthJwt });
    assert.strictEqual(meOauth.status, 200);
    assert.strictEqual(meOauth.data.user.VaiTro, 'CHUTRO', 'Existing landlord role must be preserved on Google OAuth');
    assert.strictEqual(meOauth.data.user.googleLinked, true);

    // 3. Facebook OAuth creates a brand-new SINHVIEN (Customer) account and allows setting password
    const fbConsent = await fetch(`${baseUrl}/api/auth/oauth/facebook`);
    const fbHtml = await fbConsent.text();
    const fbState = fbHtml.match(/name="state"\s+value="([^"]+)"/)[1];
    const fbEmail = `fb.${Date.now()}@safestay.test`;
    const fbComplete = await fetch(`${baseUrl}/api/auth/oauth/facebook/dev-complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ state: fbState, email: fbEmail, hoTen: 'Lê Hoàng Nam' }),
    });
    const fbResultHtml = await fbComplete.text();
    const fbJwt = decodeURIComponent(fbResultHtml.match(/oauth_token=([^&"]+)/)[1]);
    const fbMe = await apiReq('/api/auth/me', { token: fbJwt });
    assert.strictEqual(fbMe.data.user.VaiTro, 'SINHVIEN');
    assert.strictEqual(fbMe.data.user.facebookLinked, true);
    assert.strictEqual(fbMe.data.user.hasPassword, false);
    createdIds.users.push(fbMe.data.user.MaNguoiDung);

    // Set initial password on OAuth-created account
    const setPwd = await apiReq('/api/auth/password', {
      method: 'PUT',
      token: fbJwt,
      body: { matKhauMoi: 'NewPass789!' },
    });
    assert.strictEqual(setPwd.status, 200);

    // 4. Customer reports room #1 -> Admin sees report & notification -> Admin resolves -> Customer gets notification
    const rep = await apiReq('/api/rooms/1/report', {
      method: 'POST',
      token: fbJwt,
      body: { lyDo: 'Kiểm tra luồng báo cáo vi phạm thực tế giữa Khách hàng và Quản trị viên' },
    });
    assert.strictEqual(rep.status, 201);

    const adminNotifs = await apiReq('/api/notifications', { token: adminAuth.token });
    assert.strictEqual(adminNotifs.status, 200);
    assert.ok(adminNotifs.data.unreadCount >= 1);

    const adminReports = await apiReq('/api/admin/reports', { token: adminAuth.token });
    const targetRep = adminReports.data.reports.find((r) => r.NguoiBaoCao === fbMe.data.user.MaNguoiDung);
    assert.ok(targetRep, 'Admin must see customer violation report');

    const resRep = await apiReq(`/api/admin/reports/${targetRep.MaBaoCao}`, {
      method: 'PUT',
      token: adminAuth.token,
      body: { status: 'DA_XU_LY', ketQua: 'Đã xác minh với chủ nhà và cập nhật thông tin.' },
    });
    assert.strictEqual(resRep.status, 200);

    const custNotifs = await apiReq('/api/notifications', { token: fbJwt });
    assert.ok(custNotifs.data.notifications.some((n) => n.TieuDe.includes(String(targetRep.MaBaoCao))));

    // Clean up report row
    const pool = await getPool();
    await pool.request().input('id', sql.Int, targetRep.MaBaoCao).query('DELETE FROM BAOCAOVIPHAM WHERE MaBaoCao = @id');
  });

  await cleanup();
  server.close();

  console.log('\n====================================================');
  console.log(`REGRESSION SUMMARY: ${passed} Passed, ${failed} Failed`);
  console.log('====================================================');
  process.exit(failed > 0 ? 1 : 0);
}

run().catch(async (err) => {
  console.error('Unhandled regression error:', err);
  await cleanup();
  server.close();
  process.exit(1);
});

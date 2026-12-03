/**
 * Test-only fixture seeder.
 * Creates isolated synthetic accounts, listings, and voucher fixtures ONLY when
 * NODE_ENV=test or ALLOW_TEST_FIXTURES=true. Never runs on production init.
 */
const bcrypt = require('bcryptjs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const { getPool, sql } = require('../config/db');

const DEFAULT_TEST_PASSWORD = process.env.TEST_FIXTURE_PASSWORD || 'TestPass@2026!';

const FIXTURE_USERS = [
  { email: 'test.admin@safestay.test', hoTen: 'Phạm Quốc Bảo', role: 'QUANTRIVIEN', phone: '0900000001' },
  { email: 'test.landlord.a@safestay.test', hoTen: 'Trần Văn Hùng', role: 'CHUTRO', phone: '0900000002' },
  { email: 'test.landlord.b@safestay.test', hoTen: 'Lê Thị Hoa', role: 'CHUTRO', phone: '0900000003' },
  { email: 'test.tenant.a@safestay.test', hoTen: 'Vũ Quang Huy', role: 'SINHVIEN', phone: '0900000004' },
  { email: 'test.tenant.b@safestay.test', hoTen: 'Đặng Ngọc Mai', role: 'SINHVIEN', phone: '0900000005' },
];

async function seedTestFixtures() {
  const allowed = process.env.NODE_ENV === 'test' || process.env.ALLOW_TEST_FIXTURES === 'true';
  if (!allowed) {
    console.error('[seedTestFixtures] Refused outside test environment. Set NODE_ENV=test or ALLOW_TEST_FIXTURES=true.');
    process.exit(1);
  }

  const pool = await getPool();
  const passwordHash = await bcrypt.hash(DEFAULT_TEST_PASSWORD, 10);
  const created = {};

  for (const u of FIXTURE_USERS) {
    const existing = await pool
      .request()
      .input('email', sql.VarChar, u.email)
      .query('SELECT MaNguoiDung FROM NGUOIDUNG WHERE Email = @email');

    let userId;
    if (existing.recordset.length > 0) {
      userId = existing.recordset[0].MaNguoiDung;
      await pool
        .request()
        .input('id', sql.Int, userId)
        .input('hash', sql.VarChar, passwordHash)
        .input('role', sql.VarChar, u.role)
        .query(`
          UPDATE NGUOIDUNG
          SET MatKhauHash = @hash, VaiTro = @role, TrangThai = 'HOAT_DONG',
              EmailXacMinh = 1, SoLanDangNhapSai = 0, KhoaDangNhapDen = NULL
          WHERE MaNguoiDung = @id
        `);
    } else {
      const ins = await pool
        .request()
        .input('hoTen', sql.NVarChar, u.hoTen)
        .input('email', sql.VarChar, u.email)
        .input('phone', sql.VarChar, u.phone)
        .input('hash', sql.VarChar, passwordHash)
        .input('role', sql.VarChar, u.role)
        .query(`
          INSERT INTO NGUOIDUNG (HoTen, Email, SoDienThoai, MatKhauHash, VaiTro, LoaiHoSo, TrangThai, EmailXacMinh, HoanThienHoSo)
          OUTPUT INSERTED.MaNguoiDung
          VALUES (@hoTen, @email, @phone, @hash, @role, 'SINHVIEN', 'HOAT_DONG', 1, 1)
        `);
      userId = ins.recordset[0].MaNguoiDung;
    }

    if (u.role === 'QUANTRIVIEN') {
      await pool.request().input('id', sql.Int, userId).query(`
        IF NOT EXISTS (SELECT 1 FROM QUANTRIVIEN WHERE MaNguoiDung = @id)
          INSERT INTO QUANTRIVIEN (MaNguoiDung, CapBac, BoPhan) VALUES (@id, N'Kiểm thử', N'QA')
      `);
    } else if (u.role === 'CHUTRO') {
      await pool.request().input('id', sql.Int, userId).query(`
        IF NOT EXISTS (SELECT 1 FROM CHUTRO WHERE MaNguoiDung = @id)
          INSERT INTO CHUTRO (MaNguoiDung, DaXacMinh, NgayXacMinh) VALUES (@id, 1, GETDATE())
      `);
    } else {
      await pool.request().input('id', sql.Int, userId).query(`
        IF NOT EXISTS (SELECT 1 FROM SINHVIEN WHERE MaNguoiDung = @id)
          INSERT INTO SINHVIEN (MaNguoiDung, TruongHoc, NganhHoc) VALUES (@id, N'ĐH Công nghiệp Hà Nội', N'CNTT')
      `);
    }

    created[u.email] = { userId, role: u.role };
  }

  return { users: created, password: DEFAULT_TEST_PASSWORD };
}

if (require.main === module) {
  seedTestFixtures()
    .then((res) => {
      console.log('Test fixtures ready:', Object.keys(res.users).join(', '));
      process.exit(0);
    })
    .catch((err) => {
      console.error('Failed to seed test fixtures:', err.message);
      process.exit(1);
    });
}

module.exports = { seedTestFixtures, DEFAULT_TEST_PASSWORD };

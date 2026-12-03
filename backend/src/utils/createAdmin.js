/**
 * Production-safe CLI utility to create or promote an administrator account.
 * Usage: ADMIN_EMAIL=... ADMIN_PASSWORD=... ADMIN_NAME=... node src/utils/createAdmin.js
 */
const bcrypt = require('bcryptjs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const { getPool, sql } = require('../config/db');

async function createAdmin() {
  const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = String(process.env.ADMIN_PASSWORD || '');
  const fullName = String(process.env.ADMIN_NAME || 'Quản trị viên SafeStay').trim();

  if (!email || !password || password.length < 8) {
    console.error('Usage: ADMIN_EMAIL=you@domain.com ADMIN_PASSWORD=StrongPassword! node src/utils/createAdmin.js');
    process.exit(1);
  }

  const pool = await getPool();
  const hash = await bcrypt.hash(password, 10);

  const existing = await pool
    .request()
    .input('email', sql.VarChar, email)
    .query('SELECT MaNguoiDung FROM NGUOIDUNG WHERE Email = @email');

  let userId;
  if (existing.recordset.length > 0) {
    userId = existing.recordset[0].MaNguoiDung;
    await pool
      .request()
      .input('id', sql.Int, userId)
      .input('hash', sql.VarChar, hash)
      .query(`
        UPDATE NGUOIDUNG
        SET VaiTro = 'QUANTRIVIEN', MatKhauHash = @hash, TrangThai = 'HOAT_DONG', EmailXacMinh = 1, PhienBanQuyen = PhienBanQuyen + 1
        WHERE MaNguoiDung = @id
      `);
  } else {
    const ins = await pool
      .request()
      .input('name', sql.NVarChar, fullName)
      .input('email', sql.VarChar, email)
      .input('hash', sql.VarChar, hash)
      .query(`
        INSERT INTO NGUOIDUNG (HoTen, Email, MatKhauHash, VaiTro, LoaiHoSo, TrangThai, EmailXacMinh, HoanThienHoSo)
        OUTPUT INSERTED.MaNguoiDung
        VALUES (@name, @email, @hash, 'QUANTRIVIEN', 'KHAC', 'HOAT_DONG', 1, 1)
      `);
    userId = ins.recordset[0].MaNguoiDung;
  }

  await pool.request().input('id', sql.Int, userId).query(`
    IF NOT EXISTS (SELECT 1 FROM QUANTRIVIEN WHERE MaNguoiDung = @id)
      INSERT INTO QUANTRIVIEN (MaNguoiDung, CapBac, BoPhan) VALUES (@id, N'Quản trị hệ thống', N'Vận hành')
  `);

  console.log(`Administrator account ready for ${email} (ID ${userId}).`);
  process.exit(0);
}

createAdmin().catch((err) => {
  console.error('Failed to create admin:', err.message);
  process.exit(1);
});

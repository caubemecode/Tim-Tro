const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { query } = require('../config/db');
const { authenticateJWT, JWT_SECRET } = require('../middleware/auth');
const { sendOtpEmail } = require('../utils/mailer');

/**
 * Helper to generate 6-digit OTP
 */
function generateOtp() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

/**
 * POST /api/auth/register
 */
router.post('/register', async (req, res) => {
  try {
    const { hoTen, email, soDienThoai, matKhau, xacNhanMatKhau, vaiTro, loaiHoSo } = req.body;

    if (!hoTen || !email || !matKhau) {
      return res.status(400).json({ success: false, message: 'Vui lòng cung cấp đầy đủ họ tên, email và mật khẩu.' });
    }

    if (matKhau !== xacNhanMatKhau) {
      return res.status(400).json({ success: false, message: 'Mật khẩu xác nhận không khớp.' });
    }

    if (matKhau.length < 6) {
      return res.status(400).json({ success: false, message: 'Mật khẩu phải có độ dài tối thiểu 6 ký tự.' });
    }

    // Role check
    const allowedRoles = ['SINHVIEN', 'CHUTRO'];
    const selectedRole = allowedRoles.includes(vaiTro) ? vaiTro : 'SINHVIEN';
    const selectedProfileType = ['SINHVIEN', 'NGUOI_DI_LAM', 'KHAC'].includes(loaiHoSo) ? loaiHoSo : 'SINHVIEN';

    // Check duplicate email
    const existing = await query(`SELECT MaNguoiDung, TrangThai FROM [dbo].[NGUOIDUNG] WHERE Email = @email`, { email: email.toLowerCase() });
    if (existing.recordset.length > 0) {
      return res.status(409).json({ success: false, message: 'Email này đã được đăng ký trên hệ thống SafeStay.' });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const matKhauHash = await bcrypt.hash(matKhau, salt);

    // Insert user with status CHO_XAC_MINH
    const userInsert = await query(
      `INSERT INTO [dbo].[NGUOIDUNG] (HoTen, Email, SoDienThoai, MatKhauHash, VaiTro, LoaiHoSo, TrangThai, EmailXacMinh, HoanThienHoSo)
       OUTPUT INSERTED.MaNguoiDung
       VALUES (@hoTen, @email, @soDienThoai, @matKhauHash, @vaiTro, @loaiHoSo, 'CHO_XAC_MINH', 0, 0)`,
      {
        hoTen,
        email: email.toLowerCase(),
        soDienThoai: soDienThoai || null,
        matKhauHash,
        vaiTro: selectedRole,
        loaiHoSo: selectedProfileType
      }
    );

    const userId = userInsert.recordset[0].MaNguoiDung;

    // Create role specific sub-record
    if (selectedRole === 'SINHVIEN') {
      await query(`INSERT INTO [dbo].[SINHVIEN] (MaNguoiDung) VALUES (@userId)`, { userId });
    } else if (selectedRole === 'CHUTRO') {
      await query(`INSERT INTO [dbo].[CHUTRO] (MaNguoiDung) VALUES (@userId)`, { userId });
    }

    // Generate 6-digit OTP valid for 5 minutes
    const otp = generateOtp();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await query(
      `INSERT INTO [dbo].[MAOTP] (Email, MaOTP, LoaiOTP, HetHanLuc, DaSuDung)
       VALUES (@email, @otp, 'DANG_KY', @expiresAt, 0)`,
      { email: email.toLowerCase(), otp, expiresAt }
    );

    // Send email / log OTP
    await sendOtpEmail(email, otp, 'Xác thực đăng ký tài khoản SafeStay');

    return res.status(201).json({
      success: true,
      message: 'Đăng ký thành công! Vui lòng nhập mã OTP 6 chữ số đã gửi về email để kích hoạt tài khoản.',
      email: email.toLowerCase(),
      requireOtp: true
    });
  } catch (err) {
    console.error('Register error:', err);
    return res.status(500).json({ success: false, message: 'Lỗi máy chủ khi đăng ký: ' + err.message });
  }
});

/**
 * POST /api/auth/verify-otp
 */
router.post('/verify-otp', async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({ success: false, message: 'Vui lòng cung cấp email và mã OTP.' });
    }

    const cleanEmail = email.toLowerCase().trim();
    const cleanOtp = otp.toString().trim();

    // Find active OTP record
    const otpResult = await query(
      `SELECT TOP 1 Id, MaOTP, HetHanLuc, DaSuDung, SoLanThu
       FROM [dbo].[MAOTP]
       WHERE Email = @email AND DaSuDung = 0
       ORDER BY NgayTao DESC`,
      { email: cleanEmail }
    );

    if (otpResult.recordset.length === 0) {
      return res.status(400).json({ success: false, message: 'Mã xác thực không tồn tại hoặc đã được sử dụng. Vui lòng gửi lại mã mới.' });
    }

    const otpRecord = otpResult.recordset[0];

    // Check expiration
    if (new Date() > new Date(otpRecord.HetHanLuc)) {
      return res.status(400).json({ success: false, message: 'Mã OTP đã hết hạn (quá 5 phút). Vui lòng yêu cầu mã mới.' });
    }

    // Check match
    if (otpRecord.MaOTP !== cleanOtp) {
      // Increment attempt counter
      await query(`UPDATE [dbo].[MAOTP] SET SoLanThu = SoLanThu + 1 WHERE Id = @id`, { id: otpRecord.Id });
      return res.status(400).json({ success: false, message: 'Mã OTP không chính xác. Vui lòng kiểm tra lại.' });
    }

    // Mark OTP used
    await query(`UPDATE [dbo].[MAOTP] SET DaSuDung = 1 WHERE Id = @id`, { id: otpRecord.Id });

    // Activate user
    const updateResult = await query(
      `UPDATE [dbo].[NGUOIDUNG]
       SET TrangThai = 'HOAT_DONG', EmailXacMinh = 1, NgayCapNhat = GETDATE()
       OUTPUT INSERTED.MaNguoiDung, INSERTED.HoTen, INSERTED.Email, INSERTED.SoDienThoai, INSERTED.VaiTro, INSERTED.LoaiHoSo, INSERTED.AnhDaiDien, INSERTED.HoanThienHoSo
       WHERE Email = @email`,
      { email: cleanEmail }
    );

    const user = updateResult.recordset[0];

    // Generate JWT token
    const token = jwt.sign(
      { id: user.MaNguoiDung, email: user.Email, role: user.VaiTro },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    return res.json({
      success: true,
      message: 'Xác thực tài khoản thành công! Chào mừng bạn đến với SafeStay.',
      token,
      user
    });
  } catch (err) {
    console.error('Verify OTP error:', err);
    return res.status(500).json({ success: false, message: 'Lỗi hệ thống khi xác thực: ' + err.message });
  }
});

/**
 * POST /api/auth/resend-otp
 */
router.post('/resend-otp', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ success: false, message: 'Vui lòng cung cấp email.' });
    }

    const cleanEmail = email.toLowerCase().trim();
    const userResult = await query(`SELECT MaNguoiDung FROM [dbo].[NGUOIDUNG] WHERE Email = @email`, { email: cleanEmail });
    if (userResult.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy tài khoản với email này.' });
    }

    const otp = generateOtp();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await query(
      `INSERT INTO [dbo].[MAOTP] (Email, MaOTP, LoaiOTP, HetHanLuc, DaSuDung)
       VALUES (@email, @otp, 'DANG_KY', @expiresAt, 0)`,
      { email: cleanEmail, otp, expiresAt }
    );

    await sendOtpEmail(cleanEmail, otp, 'Gửi lại mã OTP xác thực SafeStay');

    return res.json({ success: true, message: 'Đã gửi lại mã OTP mới. Vui lòng kiểm tra hộp thư.' });
  } catch (err) {
    console.error('Resend OTP error:', err);
    return res.status(500).json({ success: false, message: 'Lỗi gửi lại mã OTP: ' + err.message });
  }
});

/**
 * POST /api/auth/login
 */
router.post('/login', async (req, res) => {
  try {
    const { email, matKhau } = req.body;

    if (!email || !matKhau) {
      return res.status(400).json({ success: false, message: 'Vui lòng nhập email và mật khẩu.' });
    }

    const cleanEmail = email.toLowerCase().trim();
    const result = await query(
      `SELECT MaNguoiDung, HoTen, Email, SoDienThoai, MatKhauHash, VaiTro, LoaiHoSo, TrangThai, AnhDaiDien, EmailXacMinh, HoanThienHoSo
       FROM [dbo].[NGUOIDUNG] WHERE Email = @email`,
      { email: cleanEmail }
    );

    if (result.recordset.length === 0) {
      return res.status(401).json({ success: false, message: 'Email hoặc mật khẩu không chính xác.' });
    }

    const user = result.recordset[0];

    if (user.TrangThai === 'KHOA') {
      return res.status(403).json({ success: false, message: 'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ ban quản trị SafeStay.' });
    }

    if (user.TrangThai === 'CHO_XAC_MINH' && !user.EmailXacMinh) {
      return res.status(403).json({
        success: false,
        message: 'Tài khoản chưa được kích hoạt mã OTP. Vui lòng nhập mã xác thực email.',
        requireOtp: true,
        email: user.Email
      });
    }

    // Check password
    const isMatch = await bcrypt.compare(matKhau, user.MatKhauHash);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Email hoặc mật khẩu không chính xác.' });
    }

    // Generate JWT token
    const token = jwt.sign(
      { id: user.MaNguoiDung, email: user.Email, role: user.VaiTro },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    delete user.MatKhauHash;

    // Audit log
    await query(
      `INSERT INTO [dbo].[NHATKYHETHONG] (MaNguoiDung, HanhDong, ChiTiet, DiaChiIP)
       VALUES (@userId, N'Đăng nhập', N'Đăng nhập thành công bằng email', @ip)`,
      { userId: user.MaNguoiDung, ip: req.ip || '127.0.0.1' }
    );

    return res.json({
      success: true,
      message: 'Đăng nhập thành công!',
      token,
      user
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ success: false, message: 'Lỗi đăng nhập: ' + err.message });
  }
});

/**
 * GET /api/auth/me
 */
router.get('/me', authenticateJWT, async (req, res) => {
  try {
    const user = req.user;

    // Extra details based on role
    let extra = {};
    if (user.VaiTro === 'SINHVIEN') {
      const sv = await query(`SELECT MaSinhVien, TruongHoc, NganhHoc, NamHoc, DaXacMinh FROM [dbo].[SINHVIEN] WHERE MaNguoiDung = @id`, { id: user.MaNguoiDung });
      if (sv.recordset.length > 0) extra = sv.recordset[0];
    } else if (user.VaiTro === 'CHUTRO') {
      const ct = await query(`SELECT SoCCCD, DaXacMinh, DanhGiaTrungBinh, TongSoDanhGia FROM [dbo].[CHUTRO] WHERE MaNguoiDung = @id`, { id: user.MaNguoiDung });
      if (ct.recordset.length > 0) extra = ct.recordset[0];
    }

    return res.json({
      success: true,
      user: { ...user, ...extra }
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * PUT /api/auth/profile
 */
router.put('/profile', authenticateJWT, async (req, res) => {
  try {
    const { hoTen, soDienThoai, loaiHoSo, anhDaiDien, maSinhVien, truongHoc, nganhHoc, soCCCD } = req.body;

    await query(
      `UPDATE [dbo].[NGUOIDUNG]
       SET HoTen = COALESCE(@hoTen, HoTen),
           SoDienThoai = COALESCE(@soDienThoai, SoDienThoai),
           LoaiHoSo = COALESCE(@loaiHoSo, LoaiHoSo),
           AnhDaiDien = COALESCE(@anhDaiDien, AnhDaiDien),
           HoanThienHoSo = 1,
           NgayCapNhat = GETDATE()
       WHERE MaNguoiDung = @id`,
      {
        id: req.user.MaNguoiDung,
        hoTen: hoTen || null,
        soDienThoai: soDienThoai || null,
        loaiHoSo: loaiHoSo || null,
        anhDaiDien: anhDaiDien || null
      }
    );

    if (req.user.VaiTro === 'SINHVIEN') {
      await query(
        `UPDATE [dbo].[SINHVIEN]
         SET MaSinhVien = COALESCE(@maSinhVien, MaSinhVien),
             TruongHoc = COALESCE(@truongHoc, TruongHoc),
             NganhHoc = COALESCE(@nganhHoc, NganhHoc)
         WHERE MaNguoiDung = @id`,
        { id: req.user.MaNguoiDung, maSinhVien: maSinhVien || null, truongHoc: truongHoc || null, nganhHoc: nganhHoc || null }
      );
    } else if (req.user.VaiTro === 'CHUTRO') {
      await query(
        `UPDATE [dbo].[CHUTRO]
         SET SoCCCD = COALESCE(@soCCCD, SoCCCD)
         WHERE MaNguoiDung = @id`,
        { id: req.user.MaNguoiDung, soCCCD: soCCCD || null }
      );
    }

    return res.json({ success: true, message: 'Cập nhật hồ sơ cá nhân thành công!' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Lỗi cập nhật hồ sơ: ' + err.message });
  }
});

/**
 * GET /api/auth/oauth/status
 * Returns clear status of Google / Facebook / Passkey integration
 */
router.get('/oauth/status', (req, res) => {
  res.json({
    google: {
      configured: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
      clientId: process.env.GOOGLE_CLIENT_ID ? 'Configured (Masked)' : null
    },
    facebook: {
      configured: Boolean(process.env.FACEBOOK_APP_ID && process.env.FACEBOOK_APP_SECRET),
      appId: process.env.FACEBOOK_APP_ID ? 'Configured (Masked)' : null
    },
    webauthn: {
      supported: true,
      rpName: 'SafeStay Vietnam',
      rpId: 'localhost'
    }
  });
});

/**
 * POST /api/auth/google
 */
router.post('/google', async (req, res) => {
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    return res.status(501).json({
      success: false,
      message: 'Chức năng Đăng nhập Google chưa được cấu hình Client ID / Secret trên file môi trường (.env) máy chủ.',
      configGuide: 'Vui lòng cung cấp GOOGLE_CLIENT_ID và GOOGLE_CLIENT_SECRET trong file .env để kích hoạt đăng nhập Google OAuth 2.0 thật.'
    });
  }
  // When credentials are provided, token verification occurs here
  return res.status(400).json({ success: false, message: 'Mã xác thực Google ID Token không hợp lệ.' });
});

/**
 * POST /api/auth/facebook
 */
router.post('/facebook', async (req, res) => {
  if (!process.env.FACEBOOK_APP_ID || !process.env.FACEBOOK_APP_SECRET) {
    return res.status(501).json({
      success: false,
      message: 'Chức năng Đăng nhập Facebook chưa được cấu hình App ID / Secret trên file môi trường (.env) máy chủ.',
      configGuide: 'Vui lòng cung cấp FACEBOOK_APP_ID và FACEBOOK_APP_SECRET trong file .env để kích hoạt đăng nhập Facebook OAuth thật.'
    });
  }
  return res.status(400).json({ success: false, message: 'Mã Facebook Access Token không hợp lệ.' });
});

module.exports = router;

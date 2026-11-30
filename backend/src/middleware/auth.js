const jwt = require('jsonwebtoken');
const { query } = require('../config/db');

const JWT_SECRET = process.env.JWT_SECRET || 'SafeStay_SuperSecretKey_2026_HaUI_FullStack_System';

/**
 * Middleware authenticate JWT token
 */
async function authenticateJWT(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'Vui lòng đăng nhập để thực hiện chức năng này.'
    });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    // Verify user still exists and is active
    const userResult = await query(
      `SELECT MaNguoiDung, HoTen, Email, SoDienThoai, VaiTro, LoaiHoSo, TrangThai, AnhDaiDien, EmailXacMinh, HoanThienHoSo
       FROM [dbo].[NGUOIDUNG] WHERE MaNguoiDung = @id`,
      { id: decoded.id }
    );

    if (userResult.recordset.length === 0) {
      return res.status(401).json({ success: false, message: 'Tài khoản không tồn tại trên hệ thống.' });
    }

    const user = userResult.recordset[0];
    if (user.TrangThai === 'KHOA') {
      return res.status(403).json({ success: false, message: 'Tài khoản đã bị tạm khóa do vi phạm chính sách.' });
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.' });
  }
}

/**
 * Optional authentication: attaches req.user if token is present and valid
 */
async function optionalAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      const userResult = await query(
        `SELECT MaNguoiDung, HoTen, Email, SoDienThoai, VaiTro, LoaiHoSo, TrangThai, AnhDaiDien, EmailXacMinh, HoanThienHoSo
         FROM [dbo].[NGUOIDUNG] WHERE MaNguoiDung = @id`,
        { id: decoded.id }
      );
      if (userResult.recordset.length > 0 && userResult.recordset[0].TrangThai !== 'KHOA') {
        req.user = userResult.recordset[0];
      }
    } catch (e) {
      // Ignored for optional
    }
  }
  next();
}

/**
 * Role-Based Access Control (RBAC) middleware
 * @param  {...string} allowedRoles 
 */
function requireRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Yêu cầu xác thực tài khoản.' });
    }
    if (!allowedRoles.includes(req.user.VaiTro)) {
      return res.status(403).json({
        success: false,
        message: `Bạn không có quyền truy cập chức năng này. Yêu cầu vai trò: ${allowedRoles.join(', ')}`
      });
    }
    next();
  };
}

module.exports = {
  authenticateJWT,
  optionalAuth,
  requireRoles,
  JWT_SECRET
};

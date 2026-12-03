const jwt = require('jsonwebtoken');
const { getPool, sql } = require('../config/db');
require('dotenv').config();

const JWT_SECRET = process.env.JWT_SECRET || 'SafeStay_SuperSecretKey_2026_HaUI_FullStack_System';

/**
 * Resolve live user record from SQL Server so role changes & account locks take
 * effect immediately on existing sessions without trusting stale JWT claims.
 */
async function loadLiveUser(userId) {
  const pool = await getPool();
  const result = await pool
    .request()
    .input('userId', sql.Int, userId)
    .query(`
      SELECT MaNguoiDung, HoTen, Email, SoDienThoai, VaiTro, LoaiHoSo,
             TrangThai, AnhDaiDien, EmailXacMinh, HoanThienHoSo, PhienBanQuyen
      FROM NGUOIDUNG
      WHERE MaNguoiDung = @userId
    `);
  return result.recordset[0] || null;
}

/**
 * Mandatory JWT authentication middleware.
 * Returns 401 when missing/invalid/expired, 403 when account is locked.
 */
async function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Phiên đăng nhập không tồn tại. Vui lòng đăng nhập để tiếp tục.',
    });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, JWT_SECRET);
  } catch (err) {
    return res.status(401).json({
      success: false,
      message: 'Phiên đăng nhập đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.',
    });
  }

  try {
    const dbUser = await loadLiveUser(decoded.userId);
    if (!dbUser) {
      return res.status(401).json({
        success: false,
        message: 'Tài khoản không còn tồn tại.',
      });
    }

    if (dbUser.TrangThai === 'KHOA') {
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_LOCKED',
        message: 'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.',
      });
    }

    if (dbUser.TrangThai === 'CHO_XAC_MINH') {
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_UNVERIFIED',
        message: 'Tài khoản chưa xác minh email.',
      });
    }

    req.user = {
      userId: dbUser.MaNguoiDung,
      MaNguoiDung: dbUser.MaNguoiDung,
      email: dbUser.Email,
      Email: dbUser.Email,
      hoTen: dbUser.HoTen,
      HoTen: dbUser.HoTen,
      vaiTro: dbUser.VaiTro,
      VaiTro: dbUser.VaiTro,
      trangThai: dbUser.TrangThai,
      phienBanQuyen: dbUser.PhienBanQuyen || 1,
    };
    return next();
  } catch (err) {
    console.error('[Auth Middleware] DB lookup failed:', err.message);
    return res.status(500).json({
      success: false,
      message: 'Không thể xác thực phiên làm việc lúc này.',
    });
  }
}

/**
 * Optional authentication for public endpoints (room search, chatbot, etc.).
 * Invalid or locked tokens degrade to guest instead of breaking public reads,
 * EXCEPT if explicitly checked by callers.
 */
async function optionalAuth(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) {
    req.user = null;
    return next();
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const dbUser = await loadLiveUser(decoded.userId);
    if (dbUser && dbUser.TrangThai === 'HOAT_DONG') {
      req.user = {
        userId: dbUser.MaNguoiDung,
        MaNguoiDung: dbUser.MaNguoiDung,
        email: dbUser.Email,
        Email: dbUser.Email,
        hoTen: dbUser.HoTen,
        HoTen: dbUser.HoTen,
        vaiTro: dbUser.VaiTro,
        VaiTro: dbUser.VaiTro,
        trangThai: dbUser.TrangThai,
        phienBanQuyen: dbUser.PhienBanQuyen || 1,
      };
    } else {
      req.user = null;
    }
  } catch {
    req.user = null;
  }
  return next();
}

/**
 * Role-based authorization middleware (strictly checks live DB VaiTro).
 */
function requireRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Vui lòng đăng nhập để tiếp tục.',
      });
    }
    if (!allowedRoles.includes(req.user.VaiTro)) {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN_ROLE',
        message: 'Bạn không có quyền truy cập khu vực này.',
      });
    }
    return next();
  };
}

function signUserToken(user) {
  return jwt.sign(
    {
      userId: user.MaNguoiDung,
      email: user.Email,
      vaiTro: user.VaiTro,
      hoTen: user.HoTen,
      roleVersion: user.PhienBanQuyen || 1,
    },
    JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

module.exports = {
  authenticateToken,
  authenticateJWT: authenticateToken,
  optionalAuth,
  requireRoles,
  loadLiveUser,
  signUserToken,
  JWT_SECRET,
};

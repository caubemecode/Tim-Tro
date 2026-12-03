const express = require('express');
const { getPool, sql } = require('../config/db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

/**
 * 1. GET /api/notifications
 * Shared notification feed for all signed-in roles (Khách hàng, Chủ trọ, Quản trị viên).
 */
router.get('/', authenticateToken, async (req, res) => {
  try {
    const pool = await getPool();
    const uid = req.user.userId;

    const [listRes, countRes] = await Promise.all([
      pool
        .request()
        .input('uid', sql.Int, uid)
        .query(`
          SELECT TOP 25 MaThongBao, TieuDe, NoiDung, LoaiThongBao, DuongDan, DaDoc, NgayTao
          FROM THONGBAO
          WHERE MaNguoiDung = @uid
          ORDER BY NgayTao DESC
        `),
      pool
        .request()
        .input('uid', sql.Int, uid)
        .query(`
          SELECT COUNT(*) AS unreadCount
          FROM THONGBAO
          WHERE MaNguoiDung = @uid AND DaDoc = 0
        `),
    ]);

    return res.json({
      success: true,
      unreadCount: countRes.recordset[0]?.unreadCount || 0,
      notifications: listRes.recordset,
    });
  } catch (err) {
    console.error('[Notifications Get Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa tải được thông báo.' });
  }
});

/**
 * 2. PUT /api/notifications/read-all
 */
router.put('/read-all', authenticateToken, async (req, res) => {
  try {
    const pool = await getPool();
    await pool
      .request()
      .input('uid', sql.Int, req.user.userId)
      .query('UPDATE THONGBAO SET DaDoc = 1 WHERE MaNguoiDung = @uid AND DaDoc = 0');

    return res.json({ success: true, message: 'Đã đánh dấu đã đọc toàn bộ thông báo.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa cập nhật được thông báo.' });
  }
});

/**
 * 3. PUT /api/notifications/:id/read
 */
router.put('/:id/read', authenticateToken, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ success: false, message: 'Mã thông báo không hợp lệ.' });
    }
    const pool = await getPool();
    await pool
      .request()
      .input('id', sql.Int, id)
      .input('uid', sql.Int, req.user.userId)
      .query('UPDATE THONGBAO SET DaDoc = 1 WHERE MaThongBao = @id AND MaNguoiDung = @uid');

    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa cập nhật được thông báo.' });
  }
});

module.exports = router;

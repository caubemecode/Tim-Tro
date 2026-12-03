const express = require('express');
const router = express.Router();
const { query } = require('../config/db');
const { optionalAuth, authenticateJWT } = require('../middleware/auth');

/**
 * GET /api/community/posts - Get community reports & feedback
 * Automatically filters out anonymous posts expired after 48 hours
 */
router.get('/posts', optionalAuth, async (req, res) => {
  try {
    const { type } = req.query;

    // Filter: if LaAnDanh = 1, only show if HetHanLuc > GETDATE()
    let sqlQuery = `
      SELECT p.*, nd.AnhDaiDien,
             (SELECT COUNT(*) FROM [dbo].[XACNHANPHANANH] x WHERE x.MaPhanAnh = p.MaPhanAnh AND x.DongY = 1) AS LuotDongY
      FROM [dbo].[PHANANHCONGDONG] p
      LEFT JOIN [dbo].[NGUOIDUNG] nd ON p.MaNguoiDung = nd.MaNguoiDung
      WHERE p.TrangThai = 'DA_DUYET'
        AND (p.LaAnDanh = 0 OR p.HetHanLuc IS NULL OR p.HetHanLuc > GETDATE())
    `;
    const params = {};

    if (type) {
      sqlQuery += ` AND p.LoaiPhanAnh = @type`;
      params.type = type;
    }

    sqlQuery += ` ORDER BY p.NgayTao DESC`;

    const result = await query(sqlQuery, params);
    return res.json({
      success: true,
      total: result.recordset.length,
      posts: result.recordset
    });
  } catch (err) {
    console.error('Community posts error:', err);
    return res.status(500).json({ success: false, message: 'Lỗi tải phản ánh cộng đồng: ' + err.message });
  }
});

/**
 * POST /api/community/posts - Create report (authenticated or anonymous)
 */
router.post('/posts', optionalAuth, async (req, res) => {
  try {
    const {
      tieuDe,
      noiDung,
      loaiPhanAnh,
      tenNguoiGui,
      diaChi,
      viDo,
      kinhDo,
      laAnDanh = 0
    } = req.body;

    if (!tieuDe || !noiDung || !loaiPhanAnh) {
      return res.status(400).json({ success: false, message: 'Vui lòng cung cấp tiêu đề, nội dung và loại phản ánh.' });
    }

    const userId = req.user ? req.user.MaNguoiDung : null;
    const isAnonymous = Boolean(laAnDanh || !userId);
    const authorName = isAnonymous ? (tenNguoiGui || 'Thành viên ẩn danh SafeStay') : (req.user.HoTen || 'Thành viên SafeStay');

    // Rule: Anonymous posts expire after 48 hours
    let expiresAt = null;
    if (isAnonymous) {
      expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
    }

    const insertRes = await query(
      `INSERT INTO [dbo].[PHANANHCONGDONG] (
        TieuDe, NoiDung, LoaiPhanAnh, MaNguoiDung, TenNguoiGui,
        ViDo, KinhDo, DiaChi, LaAnDanh, HetHanLuc, TrangThai, DoTinCay
      )
      OUTPUT INSERTED.MaPhanAnh
      VALUES (
        @tieuDe, @noiDung, @loaiPhanAnh, @userId, @authorName,
        @viDo, @kinhDo, @diaChi, @isAnonymous, @expiresAt, 'DA_DUYET', @doTinCay
      )`,
      {
        tieuDe,
        noiDung,
        loaiPhanAnh,
        userId,
        authorName,
        viDo: parseFloat(viDo) || null,
        kinhDo: parseFloat(kinhDo) || null,
        diaChi: diaChi || '',
        isAnonymous: isAnonymous ? 1 : 0,
        expiresAt,
        doTinCay: userId ? 'TRUNG_BINH' : 'CHUA_XAC_MINH'
      }
    );

    return res.status(201).json({
      success: true,
      message: isAnonymous
        ? 'Đã đăng phản ánh ẩn danh (hiển thị trong 48 giờ).'
        : 'Đã đăng phản ánh của bạn.',
      postId: insertRes.recordset[0].MaPhanAnh
    });
  } catch (err) {
    console.error('Create community post error:', err);
    return res.status(500).json({ success: false, message: 'Chưa gửi được phản ánh lúc này.' });
  }
});

/**
 * POST /api/community/posts/:id/verify - Confirm post accuracy
 */
router.post('/posts/:id/verify', authenticateJWT, async (req, res) => {
  try {
    const postId = parseInt(req.params.id, 10);
    const userId = req.user.MaNguoiDung;
    const { agree = true, comment = '' } = req.body;

    const existing = await query(
      `SELECT Id FROM [dbo].[XACNHANPHANANH] WHERE MaPhanAnh = @postId AND MaNguoiDung = @userId`,
      { postId, userId }
    );

    if (existing.recordset.length > 0) {
      return res.status(400).json({ success: false, message: 'Bạn đã xác nhận phản ánh này trước đó.' });
    }

    await query(
      `INSERT INTO [dbo].[XACNHANPHANANH] (MaPhanAnh, MaNguoiDung, DongY, NhanXet)
       VALUES (@postId, @userId, @agree, @comment)`,
      { postId, userId, agree: agree ? 1 : 0, comment }
    );

    await query(
      `UPDATE [dbo].[PHANANHCONGDONG]
       SET SoXacNhan = SoXacNhan + 1,
           DoTinCay = CASE WHEN SoXacNhan + 1 >= 5 THEN 'CAO' ELSE 'TRUNG_BINH' END
       WHERE MaPhanAnh = @postId`,
      { postId }
    );

    return res.json({ success: true, message: 'Đã ghi nhận xác nhận của bạn.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa cập nhật được xác nhận.' });
  }
});

/**
 * DELETE /api/community/posts/:id
 * Author or QUANTRIVIEN can hide/remove inaccurate or spam feedback posts.
 */
router.delete('/posts/:id', authenticateJWT, async (req, res) => {
  try {
    const postId = parseInt(req.params.id, 10);
    const cur = await query(
      `SELECT MaPhanAnh, MaNguoiDung FROM [dbo].[PHANANHCONGDONG] WHERE MaPhanAnh = @postId`,
      { postId }
    );

    if (cur.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy bài phản ánh.' });
    }

    const post = cur.recordset[0];
    const isOwner = post.MaNguoiDung && Number(post.MaNguoiDung) === Number(req.user.MaNguoiDung);
    const isAdmin = req.user.VaiTro === 'QUANTRIVIEN';

    if (!isOwner && !isAdmin) {
      return res.status(403).json({ success: false, message: 'Bạn không có quyền gỡ bài phản ánh này.' });
    }

    await query(
      `UPDATE [dbo].[PHANANHCONGDONG] SET TrangThai = 'BI_TU_CHOI' WHERE MaPhanAnh = @postId`,
      { postId }
    );

    return res.json({ success: true, message: isAdmin ? 'Đã gỡ bài phản ánh khỏi trang công khai.' : 'Đã xóa bài phản ánh của bạn.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa gỡ được bài phản ánh.' });
  }
});

module.exports = router;

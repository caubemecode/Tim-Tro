const express = require('express');
const router = express.Router();
const { query } = require('../config/db');
const { authenticateJWT, requireRoles } = require('../middleware/auth');

// All routes require QUANTRIVIEN
router.use(authenticateJWT, requireRoles('QUANTRIVIEN'));

/**
 * GET /api/admin/statistics - Comprehensive analytics from MSSQL
 */
router.get('/statistics', async (req, res) => {
  try {
    // 1. Users count by role
    const usersCountRes = await query(
      `SELECT VaiTro, COUNT(*) AS count FROM [dbo].[NGUOIDUNG] GROUP BY VaiTro`
    );
    const users = { total: 0, student: 0, landlord: 0, admin: 0 };
    usersCountRes.recordset.forEach(r => {
      users.total += r.count;
      if (r.VaiTro === 'SINHVIEN') users.student = r.count;
      else if (r.VaiTro === 'CHUTRO') users.landlord = r.count;
      else if (r.VaiTro === 'QUANTRIVIEN') users.admin = r.count;
    });

    // 2. Listings count by status
    const listingsCountRes = await query(
      `SELECT TrangThai, COUNT(*) AS count FROM [dbo].[TINDANG] GROUP BY TrangThai`
    );
    const listings = { total: 0, approved: 0, pending: 0, rejected: 0, draft: 0, hidden: 0 };
    listingsCountRes.recordset.forEach(r => {
      listings.total += r.count;
      if (r.TrangThai === 'DA_DUYET') listings.approved = r.count;
      else if (r.TrangThai === 'CHO_DUYET') listings.pending = r.count;
      else if (r.TrangThai === 'BI_TU_CHOI') listings.rejected = r.count;
      else if (r.TrangThai === 'NHAP') listings.draft = r.count;
      else if (r.TrangThai === 'TAM_AN') listings.hidden = r.count;
    });

    // 3. Appointments count
    const apptCountRes = await query(`SELECT COUNT(*) AS total FROM [dbo].[LICHXEMPHONG]`);
    const totalAppointments = apptCountRes.recordset[0].total;

    // 4. Roommates profiles and invitations
    const roommatesRes = await query(
      `SELECT 
         (SELECT COUNT(*) FROM [dbo].[HOSOOGHEP]) AS totalProfiles,
         (SELECT COUNT(*) FROM [dbo].[LOIMOIKETNOI]) AS totalInvitations,
         (SELECT COUNT(*) FROM [dbo].[LOIMOIKETNOI] WHERE TrangThai = 'DA_DONG_Y') AS matchedCount`
    );
    const roommateStats = roommatesRes.recordset[0];

    // 5. Reports & Flood points
    const reportsRes = await query(
      `SELECT 
         (SELECT COUNT(*) FROM [dbo].[BAOCAOVIPHAM]) AS totalViolationReports,
         (SELECT COUNT(*) FROM [dbo].[BAOCAOVIPHAM] WHERE TrangThai = 'CHO_XU_LY') AS pendingViolationReports,
         (SELECT COUNT(*) FROM [dbo].[KHUYENVUNGNGAP]) AS totalFloodPoints,
         (SELECT COUNT(*) FROM [dbo].[PHANANHCONGDONG]) AS totalCommunityPosts`
    );
    const reportStats = reportsRes.recordset[0];

    // 6. Chart: Listings by District / Area
    const chartAreaRes = await query(
      `SELECT kv.TenKhuVuc AS name, COUNT(t.MaTin) AS value
       FROM [dbo].[KHUVUC] kv
       LEFT JOIN [dbo].[TINDANG] t ON kv.MaKhuVuc = t.MaKhuVuc
       GROUP BY kv.TenKhuVuc`
    );

    // 7. Chart: Price bracket distribution
    const priceRangeRes = await query(
      `SELECT 
         CASE 
           WHEN GiaThue < 2000000 THEN N'Dưới 2 triệu'
           WHEN GiaThue BETWEEN 2000000 AND 3000000 THEN N'2 - 3 triệu'
           WHEN GiaThue BETWEEN 3000000 AND 4000000 THEN N'3 - 4 triệu'
           ELSE N'Trên 4 triệu'
         END AS priceRange,
         COUNT(*) AS count
       FROM [dbo].[TINDANG]
       GROUP BY 
         CASE 
           WHEN GiaThue < 2000000 THEN N'Dưới 2 triệu'
           WHEN GiaThue BETWEEN 2000000 AND 3000000 THEN N'2 - 3 triệu'
           WHEN GiaThue BETWEEN 3000000 AND 4000000 THEN N'3 - 4 triệu'
           ELSE N'Trên 4 triệu'
         END`
    );

    return res.json({
      success: true,
      data: {
        users,
        listings,
        totalAppointments,
        roommateStats,
        reportStats,
        charts: {
          areaDistribution: chartAreaRes.recordset,
          priceDistribution: priceRangeRes.recordset
        }
      }
    });
  } catch (err) {
    console.error('Admin statistics error:', err);
    return res.status(500).json({ success: false, message: 'Lỗi tải thống kê: ' + err.message });
  }
});

/**
 * GET /api/admin/listings - List all rooms for moderation
 */
router.get('/listings', async (req, res) => {
  try {
    const { status } = req.query;
    let sqlQuery = `
      SELECT t.*, lp.TenLoaiPhong, kv.TenKhuVuc, nd.HoTen AS TenChuTro, nd.Email AS EmailChuTro, nd.SoDienThoai AS SdtChuTro
      FROM [dbo].[TINDANG] t
      INNER JOIN [dbo].[LOAIPHONG] lp ON t.MaLoaiPhong = lp.MaLoaiPhong
      INNER JOIN [dbo].[KHUVUC] kv ON t.MaKhuVuc = kv.MaKhuVuc
      INNER JOIN [dbo].[NGUOIDUNG] nd ON t.MaChutro = nd.MaNguoiDung
    `;
    const params = {};
    if (status) {
      sqlQuery += ` WHERE t.TrangThai = @status`;
      params.status = status;
    }
    sqlQuery += ` ORDER BY t.NgayTao DESC`;

    const result = await query(sqlQuery, params);
    return res.json({ success: true, listings: result.recordset });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * PUT /api/admin/listings/:id/moderate - Approve or Reject listing
 */
router.put('/listings/:id/moderate', async (req, res) => {
  try {
    const roomId = parseInt(req.params.id, 10);
    const { action, reason } = req.body; // action: 'APPROVE' or 'REJECT'
    const adminId = req.user.MaNguoiDung;

    if (!['APPROVE', 'REJECT'].includes(action)) {
      return res.status(400).json({ success: false, message: 'Hành động không hợp lệ. Chỉ chấp nhận APPROVE hoặc REJECT.' });
    }

    const newStatus = action === 'APPROVE' ? 'DA_DUYET' : 'BI_TU_CHOI';
    const rejectReason = action === 'REJECT' ? (reason || 'Tin đăng không đáp ứng tiêu chuẩn minh bạch của SafeStay') : null;

    await query(
      `UPDATE [dbo].[TINDANG]
       SET TrangThai = @newStatus,
           LyDoTuChoi = @rejectReason,
           NgayDuyet = CASE WHEN @action = 'APPROVE' THEN GETDATE() ELSE NgayDuyet END,
           NgayCapNhat = GETDATE()
       WHERE MaTin = @roomId`,
      { newStatus, rejectReason, action, roomId }
    );

    // Audit log
    await query(
      `INSERT INTO [dbo].[LICHSUTRANGTHAI] (LoaiDoiTuong, MaDoiTuong, TrangThaiMoi, NguoiThucHien, LyDo)
       VALUES ('TINDANG', @roomId, @newStatus, @adminId, @rejectReason)`,
      { roomId, newStatus, adminId, rejectReason }
    );

    return res.json({
      success: true,
      message: action === 'APPROVE' ? 'Đã duyệt tin đăng thành công! Tin đã xuất hiện trên trang tìm kiếm.' : 'Đã từ chối tin đăng.'
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Lỗi kiểm duyệt: ' + err.message });
  }
});

/**
 * GET /api/admin/users - User management
 */
router.get('/users', async (req, res) => {
  try {
    const result = await query(
      `SELECT MaNguoiDung, HoTen, Email, SoDienThoai, VaiTro, LoaiHoSo, TrangThai, EmailXacMinh, HoanThienHoSo, NgayTao
       FROM [dbo].[NGUOIDUNG]
       ORDER BY NgayTao DESC`
    );
    return res.json({ success: true, users: result.recordset });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * PUT /api/admin/users/:id/status - Toggle lock/active user
 */
router.put('/users/:id/status', async (req, res) => {
  try {
    const userId = parseInt(req.params.id, 10);
    const { status } = req.body; // 'HOAT_DONG' or 'KHOA'

    if (!['HOAT_DONG', 'KHOA'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Trạng thái không hợp lệ.' });
    }

    await query(
      `UPDATE [dbo].[NGUOIDUNG] SET TrangThai = @status, NgayCapNhat = GETDATE() WHERE MaNguoiDung = @userId`,
      { status, userId }
    );

    return res.json({ success: true, message: `Đã cập nhật trạng thái tài khoản thành ${status}.` });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * GET /api/admin/flood-points - Manage flood points
 */
router.get('/flood-points', async (req, res) => {
  try {
    const result = await query(`SELECT * FROM [dbo].[KHUYENVUNGNGAP] ORDER BY NgayTao DESC`);
    return res.json({ success: true, floodPoints: result.recordset });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * POST /api/admin/flood-points - Add new flood point
 */
router.post('/flood-points', async (req, res) => {
  try {
    const { tenDiemNgap, viDo, kinhDo, doanDuong, mucDoNgap, moTa, nguonDuLieu } = req.body;
    await query(
      `INSERT INTO [dbo].[KHUYENVUNGNGAP] (TenDiemNgap, ViDo, KinhDo, DoanDuong, MucDoNgap, MoTa, NguonDuLieu, XacMinhChinhThuc, KichHoat)
       VALUES (@tenDiemNgap, @viDo, @kinhDo, @doanDuong, @mucDoNgap, @moTa, @nguonDuLieu, 1, 1)`,
      {
        tenDiemNgap,
        viDo: parseFloat(viDo),
        kinhDo: parseFloat(kinhDo),
        doanDuong,
        mucDoNgap: mucDoNgap || 'TRUNG_BINH',
        moTa: moTa || '',
        nguonDuLieu: nguonDuLieu || 'Ban Quản trị SafeStay'
      }
    );
    return res.status(201).json({ success: true, message: 'Đã thêm điểm cảnh báo ngập lụt mới vào bản đồ!' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * GET /api/admin/reports - View violation reports
 */
router.get('/reports', async (req, res) => {
  try {
    const result = await query(
      `SELECT b.*, nd.HoTen AS TenNguoiBaoCao, nd.Email AS EmailNguoiBaoCao
       FROM [dbo].[BAOCAOVIPHAM] b
       INNER JOIN [dbo].[NGUOIDUNG] nd ON b.NguoiBaoCao = nd.MaNguoiDung
       ORDER BY b.NgayTao DESC`
    );
    return res.json({ success: true, reports: result.recordset });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;

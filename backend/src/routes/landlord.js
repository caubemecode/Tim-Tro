const express = require('express');
const router = express.Router();
const { query } = require('../config/db');
const { authenticateJWT, requireRoles } = require('../middleware/auth');

// All routes here require CHUTRO or QUANTRIVIEN
router.use(authenticateJWT, requireRoles('CHUTRO', 'QUANTRIVIEN'));

/**
 * GET /api/landlord/statistics
 */
router.get('/statistics', async (req, res) => {
  try {
    const landlordId = req.user.MaNguoiDung;

    // Room count by status
    const statusCountsRes = await query(
      `SELECT TrangThai, COUNT(*) AS count
       FROM [dbo].[TINDANG]
       WHERE MaChutro = @id
       GROUP BY TrangThai`,
      { id: landlordId }
    );

    const counts = {
      active: 0,
      pending: 0,
      draft: 0,
      rejected: 0,
      hidden: 0,
      totalRooms: 0
    };

    statusCountsRes.recordset.forEach(row => {
      counts.totalRooms += row.count;
      if (row.TrangThai === 'DA_DUYET') counts.active = row.count;
      else if (row.TrangThai === 'CHO_DUYET') counts.pending = row.count;
      else if (row.TrangThai === 'NHAP') counts.draft = row.count;
      else if (row.TrangThai === 'BI_TU_CHOI') counts.rejected = row.count;
      else if (row.TrangThai === 'TAM_AN') counts.hidden = row.count;
    });

    // Total Views, Saves, Contacts
    const totalsRes = await query(
      `SELECT 
         ISNULL(SUM(LuotXem), 0) AS totalViews,
         ISNULL(SUM(LuotLuu), 0) AS totalSaves,
         ISNULL(SUM(LuotLienHe), 0) AS totalContacts
       FROM [dbo].[TINDANG]
       WHERE MaChutro = @id`,
      { id: landlordId }
    );
    const totals = totalsRes.recordset[0];

    // Appointment count
    const appointmentsRes = await query(
      `SELECT 
         COUNT(*) AS totalAppointments,
         SUM(CASE WHEN TrangThai = 'CHO_XAC_NHAN' THEN 1 ELSE 0 END) AS pendingAppointments
       FROM [dbo].[LICHXEMPHONG]
       WHERE MaChutro = @id`,
      { id: landlordId }
    );
    const appt = appointmentsRes.recordset[0];

    // Conversion rate: (appointments / views) * 100
    const conversionRate = totals.totalViews > 0 
      ? Math.round((appt.totalAppointments / totals.totalViews) * 100 * 10) / 10 
      : 0;

    return res.json({
      success: true,
      statistics: {
        activeListings: counts.active,
        pendingListings: counts.pending,
        draftListings: counts.draft,
        rejectedListings: counts.rejected,
        hiddenListings: counts.hidden,
        totalListings: counts.totalRooms,
        totalViews: totals.totalViews,
        totalSaves: totals.totalSaves,
        totalContacts: totals.totalContacts,
        totalAppointments: appt.totalAppointments,
        pendingAppointments: appt.pendingAppointments || 0,
        conversionRatePercent: conversionRate
      }
    });
  } catch (err) {
    console.error('Landlord stats error:', err);
    return res.status(500).json({ success: false, message: 'Lỗi tải thống kê: ' + err.message });
  }
});

/**
 * GET /api/landlord/listings - Landlord's rooms
 */
router.get('/listings', async (req, res) => {
  try {
    const landlordId = req.user.MaNguoiDung;
    const { status } = req.query;

    let sqlQuery = `
      SELECT t.*, lp.TenLoaiPhong, kv.TenKhuVuc
      FROM [dbo].[TINDANG] t
      INNER JOIN [dbo].[LOAIPHONG] lp ON t.MaLoaiPhong = lp.MaLoaiPhong
      INNER JOIN [dbo].[KHUVUC] kv ON t.MaKhuVuc = kv.MaKhuVuc
      WHERE t.MaChutro = @landlordId
    `;
    const params = { landlordId };

    if (status) {
      sqlQuery += ` AND t.TrangThai = @status`;
      params.status = status;
    }

    sqlQuery += ` ORDER BY t.NgayTao DESC`;
    const result = await query(sqlQuery, params);

    return res.json({
      success: true,
      data: result.recordset
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * POST /api/landlord/listings - 5-Step Create room listing
 */
router.post('/listings', async (req, res) => {
  try {
    const landlordId = req.user.MaNguoiDung;
    const {
      tieuDe,
      moTa,
      maLoaiPhong,
      maKhuVuc,
      diaChiChiTiet,
      viDo,
      kinhDo,
      dienTich,
      giaThue,
      tienCoc = 0,
      giaDien = 3800,
      giaNuoc = 28000,
      phiDichVu = 100000,
      phiGuiXe = 0,
      chiPhiKhac,
      soNguoiToiDa = 2,
      gioGiacTuDo = 1,
      choNuoiThuCung = 0,
      chungChu = 0,
      phongTrong = 1,
      trangThai = 'CHO_DUYET', // 'NHAP' or 'CHO_DUYET'
      tienIchIds = [],
      hinhAnhUrls = []
    } = req.body;

    // Validate
    if (!tieuDe || !moTa || !maLoaiPhong || !maKhuVuc || !diaChiChiTiet || !giaThue) {
      return res.status(400).json({ success: false, message: 'Vui lòng cung cấp đầy đủ thông tin bắt buộc của tin đăng.' });
    }

    // Expiration: 30 days default as specified in BTL6
    const expirationDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    const insertRes = await query(
      `INSERT INTO [dbo].[TINDANG] (
        TieuDe, MoTa, MaChutro, MaLoaiPhong, MaKhuVuc,
        DiaChiChiTiet, ViDo, KinhDo, DienTich, GiaThue, TienCoc,
        GiaDien, GiaNuoc, PhiDichVu, PhiGuiXe, ChiPhiKhac,
        SoNguoiToiDa, GioGiacTuDo, ChoNuoiThuCung, ChungChu, PhongTrong,
        TrangThai, NgayHetHan
      )
      OUTPUT INSERTED.MaTin
      VALUES (
        @tieuDe, @moTa, @landlordId, @maLoaiPhong, @maKhuVuc,
        @diaChiChiTiet, @viDo, @kinhDo, @dienTich, @giaThue, @tienCoc,
        @giaDien, @giaNuoc, @phiDichVu, @phiGuiXe, @chiPhiKhac,
        @soNguoiToiDa, @gioGiacTuDo, @choNuoiThuCung, @chungChu, @phongTrong,
        @trangThai, @expirationDate
      )`,
      {
        tieuDe, moTa, landlordId,
        maLoaiPhong: parseInt(maLoaiPhong, 10),
        maKhuVuc: parseInt(maKhuVuc, 10),
        diaChiChiTiet,
        viDo: parseFloat(viDo) || 21.05374,
        kinhDo: parseFloat(kinhDo) || 105.73511,
        dienTich: parseFloat(dienTich) || 20,
        giaThue: parseFloat(giaThue),
        tienCoc: parseFloat(tienCoc) || 0,
        giaDien: parseFloat(giaDien) || 0,
        giaNuoc: parseFloat(giaNuoc) || 0,
        phiDichVu: parseFloat(phiDichVu) || 0,
        phiGuiXe: parseFloat(phiGuiXe) || 0,
        chiPhiKhac: chiPhiKhac || null,
        soNguoiToiDa: parseInt(soNguoiToiDa, 10) || 2,
        gioGiacTuDo: gioGiacTuDo ? 1 : 0,
        choNuoiThuCung: choNuoiThuCung ? 1 : 0,
        chungChu: chungChu ? 1 : 0,
        phongTrong: phongTrong ? 1 : 0,
        trangThai: trangThai === 'NHAP' ? 'NHAP' : 'CHO_DUYET',
        expirationDate
      }
    );

    const roomId = insertRes.recordset[0].MaTin;

    // Attach amenities
    if (Array.isArray(tienIchIds) && tienIchIds.length > 0) {
      for (const tid of tienIchIds) {
        await query(`INSERT INTO [dbo].[TINDANG_TIENICH] (MaTin, MaTienIch) VALUES (@roomId, @tid)`, { roomId, tid });
      }
    }

    // Attach photos
    const defaultPhotos = [
      'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800',
      'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800',
      'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800'
    ];
    const photosToInsert = (Array.isArray(hinhAnhUrls) && hinhAnhUrls.length >= 3) ? hinhAnhUrls : defaultPhotos;
    for (let i = 0; i < photosToInsert.length; i++) {
      await query(
        `INSERT INTO [dbo].[HINHANHTIN] (MaTin, DuongDan, LaAnhChinh, ThuTu) VALUES (@roomId, @url, @isMain, @order)`,
        { roomId, url: photosToInsert[i], isMain: i === 0 ? 1 : 0, order: i + 1 }
      );
    }

    // State audit log
    await query(
      `INSERT INTO [dbo].[LICHSUTRANGTHAI] (LoaiDoiTuong, MaDoiTuong, TrangThaiCu, TrangThaiMoi, NguoiThucHien, LyDo)
       VALUES ('TINDANG', @roomId, NULL, @trangThai, @landlordId, N'Tạo mới tin đăng phòng trọ')`,
      { roomId, trangThai, landlordId }
    );

    return res.status(201).json({
      success: true,
      message: trangThai === 'NHAP' ? 'Đã lưu bản nháp tin đăng!' : 'Đã gửi tin đăng. Tin đang chờ Admin kiểm duyệt trong vòng 24h.',
      roomId
    });
  } catch (err) {
    console.error('Create listing error:', err);
    return res.status(500).json({ success: false, message: 'Lỗi đăng tin: ' + err.message });
  }
});

/**
 * PUT /api/landlord/listings/:id/status - Toggle active/hidden
 */
router.put('/listings/:id/status', async (req, res) => {
  try {
    const roomId = parseInt(req.params.id, 10);
    const { status } = req.body;
    const landlordId = req.user.MaNguoiDung;

    const allowed = ['TAM_AN', 'DA_DUYET', 'DA_CHO_THUE', 'CHO_DUYET'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ success: false, message: 'Trạng thái không hợp lệ.' });
    }

    await query(
      `UPDATE [dbo].[TINDANG] SET TrangThai = @status, NgayCapNhat = GETDATE() WHERE MaTin = @roomId AND MaChutro = @landlordId`,
      { status, roomId, landlordId }
    );

    return res.json({ success: true, message: 'Cập nhật trạng thái tin thành công!' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * GET /api/landlord/appointments - Manage viewing requests
 */
router.get('/appointments', async (req, res) => {
  try {
    const landlordId = req.user.MaNguoiDung;
    const result = await query(
      `SELECT l.*, t.TieuDe AS TenPhong, t.DiaChiChiTiet, nd.HoTen AS TenNguoiThue, nd.Email AS EmailNguoiThue
       FROM [dbo].[LICHXEMPHONG] l
       INNER JOIN [dbo].[TINDANG] t ON l.MaTin = t.MaTin
       INNER JOIN [dbo].[NGUOIDUNG] nd ON l.MaNguoiThue = nd.MaNguoiDung
       WHERE l.MaChutro = @landlordId
       ORDER BY l.NgayXem DESC, l.GioXem DESC`,
      { landlordId }
    );

    return res.json({ success: true, appointments: result.recordset });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;

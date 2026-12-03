const express = require('express');
const { getPool, sql } = require('../config/db');
const { authenticateToken, requireRoles } = require('../middleware/auth');
const { handleListingViolationForVouchers } = require('../services/voucherService');

const router = express.Router();

// Strictly QUANTRIVIEN only
router.use(authenticateToken, requireRoles('QUANTRIVIEN'));

/**
 * 1. GET /api/admin/listings
 * Supports filtering by status and searching by listing ID, title, or landlord.
 */
router.get('/listings', async (req, res) => {
  try {
    const pool = await getPool();
    const { status, search } = req.query;
    const reqSql = pool.request();
    let where = 'WHERE 1=1';

    if (status) {
      where += ' AND t.TrangThai = @status';
      reqSql.input('status', sql.VarChar, status);
    }
    if (search) {
      where += ' AND (CAST(t.MaTin AS VARCHAR) LIKE @q OR t.TieuDe LIKE @q OR u.HoTen LIKE @q)';
      reqSql.input('q', sql.NVarChar, `%${String(search).trim()}%`);
    }

    const result = await reqSql.query(`
      SELECT t.*, lp.TenLoaiPhong, kv.TenKhuVuc,
             u.HoTen AS TenChuTro, u.Email AS EmailChuTro, u.SoDienThoai AS SdtChuTro,
             (SELECT COUNT(*) FROM HINHANHTIN WHERE MaTin = t.MaTin) AS SoAnh
      FROM TINDANG t
      LEFT JOIN LOAIPHONG lp ON t.MaLoaiPhong = lp.MaLoaiPhong
      LEFT JOIN KHUVUC kv ON t.MaKhuVuc = kv.MaKhuVuc
      LEFT JOIN NGUOIDUNG u ON t.MaChutro = u.MaNguoiDung
      ${where}
      ORDER BY
        CASE WHEN t.TrangThai = 'CHO_DUYET' THEN 0 ELSE 1 END,
        t.NgayTao DESC
    `);

    return res.json({ success: true, listings: result.recordset });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa tải được danh sách tin kiểm duyệt.' });
  }
});

/**
 * 2. PUT /api/admin/listings/:id/moderate
 * Actions: APPROVE, REJECT (requires reason), HIDE_VIOLATION (requires reason -> moves open voucher claims to admin queue).
 */
router.put('/listings/:id/moderate', async (req, res) => {
  try {
    const maTin = parseInt(req.params.id, 10);
    const { action, reason } = req.body;
    const cleanReason = String(reason || '').trim();

    if (!['APPROVE', 'REJECT', 'HIDE_VIOLATION'].includes(action)) {
      return res.status(400).json({ success: false, message: 'Hành động kiểm duyệt không hợp lệ.' });
    }
    if ((action === 'REJECT' || action === 'HIDE_VIOLATION') && cleanReason.length < 3) {
      return res.status(400).json({ success: false, message: 'Vui lòng nhập lý do từ chối hoặc ẩn tin vi phạm.' });
    }

    const pool = await getPool();
    const curRes = await pool
      .request()
      .input('id', sql.Int, maTin)
      .query('SELECT MaTin, MaChutro, TieuDe, TrangThai FROM TINDANG WHERE MaTin = @id');

    if (curRes.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy tin đăng.' });
    }

    const room = curRes.recordset[0];
    const newStatus = action === 'APPROVE' ? 'DA_DUYET' : action === 'REJECT' ? 'BI_TU_CHOI' : 'VI_PHAM';

    if (action === 'APPROVE') {
      const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      await pool
        .request()
        .input('id', sql.Int, maTin)
        .input('exp', sql.DateTime, expiresAt)
        .query(`
          UPDATE TINDANG
          SET TrangThai = 'DA_DUYET', NgayDuyet = GETDATE(), NgayHetHan = @exp, LyDoTuChoi = NULL, NgayCapNhat = GETDATE()
          WHERE MaTin = @id
        `);
    } else {
      await pool
        .request()
        .input('id', sql.Int, maTin)
        .input('st', sql.VarChar, newStatus)
        .input('reason', sql.NVarChar, cleanReason)
        .query(`
          UPDATE TINDANG
          SET TrangThai = @st, LyDoTuChoi = @reason, NgayCapNhat = GETDATE()
          WHERE MaTin = @id
        `);
    }

    // Audit log
    await pool
      .request()
      .input('id', sql.Int, maTin)
      .input('cu', sql.VarChar, room.TrangThai)
      .input('moi', sql.VarChar, newStatus)
      .input('adminId', sql.Int, req.user.userId)
      .input('lyDo', sql.NVarChar, cleanReason || 'Duyệt hiển thị tin đăng (hạn 30 ngày)')
      .query(`
        INSERT INTO LICHSUTRANGTHAI (LoaiDoiTuong, MaDoiTuong, TrangThaiCu, TrangThaiMoi, NguoiThucHien, LyDo)
        VALUES ('TINDANG', @id, @cu, @moi, @adminId, @lyDo)
      `);

    let voucherImpact = null;
    if (action === 'HIDE_VIOLATION') {
      voucherImpact = await handleListingViolationForVouchers(pool, maTin, req.user.userId, cleanReason);
    }

    // Notify landlord
    await pool
      .request()
      .input('uid', sql.Int, room.MaChutro)
      .input('tieuDe', sql.NVarChar, action === 'APPROVE' ? 'Tin đăng đã được duyệt' : 'Tin đăng cần điều chỉnh / đã bị ẩn')
      .input(
        'noiDung',
        sql.NVarChar,
        action === 'APPROVE'
          ? `Tin "${room.TieuDe}" đã được duyệt hiển thị công khai trong 30 ngày.`
          : `Tin "${room.TieuDe}" chuyển sang ${newStatus}. Lý do: ${cleanReason}`
      )
      .query(`
        INSERT INTO THONGBAO (MaNguoiDung, LoaiThongBao, TieuDe, NoiDung, DuongDan)
        VALUES (@uid, 'DUYET_TIN', @tieuDe, @noiDung, '/landlord')
      `);

    return res.json({
      success: true,
      trangThai: newStatus,
      voucherImpact,
      message:
        action === 'APPROVE'
          ? 'Đã duyệt tin đăng thành công.'
          : action === 'REJECT'
          ? 'Đã từ chối tin đăng kèm lý do.'
          : 'Đã ẩn tin vi phạm và chuyển các ưu đãi đang mở sang hàng chờ tranh chấp.',
    });
  } catch (err) {
    console.error('[Moderate Listing Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa xử lý được kiểm duyệt tin.' });
  }
});

/**
 * 3. GET /api/admin/landlord-requests
 * Moderation queue for "Đăng phòng cho thuê" tenant -> CHUTRO upgrade requests.
 */
router.get('/landlord-requests', async (req, res) => {
  try {
    const pool = await getPool();
    const { status } = req.query;
    const reqSql = pool.request();
    let where = "WHERE y.LoaiXacMinh = 'CHUTRO'";
    if (status) {
      where += ' AND y.TrangThai = @status';
      reqSql.input('status', sql.VarChar, status);
    }

    const result = await reqSql.query(`
      SELECT y.*, y.Id AS MaYeuCau, y.NgayDuyet AS NgayXuLy,
             u.HoTen, u.Email, u.SoDienThoai, u.VaiTro AS VaiTroHienTai, u.TrangThai AS TrangThaiTaiKhoan
      FROM YEUCAUXACMINH y
      JOIN NGUOIDUNG u ON y.MaNguoiDung = u.MaNguoiDung
      ${where}
      ORDER BY CASE WHEN y.TrangThai = 'CHO_DUYET' THEN 0 ELSE 1 END, y.NgayTao DESC
    `);

    return res.json({ success: true, requests: result.recordset });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa tải được danh sách yêu cầu làm chủ trọ.' });
  }
});

/**
 * 4. PUT /api/admin/landlord-requests/:id
 * Approve -> upgrades NGUOIDUNG.VaiTro = 'CHUTRO', bumps PhienBanQuyen, creates CHUTRO record, preserves all user history!
 * Reject -> requires reason.
 */
router.put('/landlord-requests/:id', async (req, res) => {
  try {
    const reqId = parseInt(req.params.id, 10);
    const { action, reason } = req.body; // APPROVE | REJECT
    const cleanReason = String(reason || '').trim();

    if (!['APPROVE', 'REJECT'].includes(action)) {
      return res.status(400).json({ success: false, message: 'Hành động không hợp lệ.' });
    }
    if (action === 'REJECT' && cleanReason.length < 3) {
      return res.status(400).json({ success: false, message: 'Vui lòng nhập lý do từ chối yêu cầu làm chủ trọ.' });
    }

    const pool = await getPool();
    const rowRes = await pool
      .request()
      .input('id', sql.Int, reqId)
      .query("SELECT * FROM YEUCAUXACMINH WHERE Id = @id AND LoaiXacMinh = 'CHUTRO'");

    if (rowRes.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy yêu cầu nâng cấp chủ trọ.' });
    }

    const item = rowRes.recordset[0];
    if (item.TrangThai !== 'CHO_DUYET') {
      return res.status(409).json({ success: false, message: 'Yêu cầu này đã được xử lý trước đó.' });
    }

    const newStatus = action === 'APPROVE' ? 'DA_DUYET' : 'TU_CHOI';
    await pool
      .request()
      .input('id', sql.Int, reqId)
      .input('st', sql.VarChar, newStatus)
      .input('reason', sql.NVarChar, cleanReason || null)
      .input('adminId', sql.Int, req.user.userId)
      .query(`
        UPDATE YEUCAUXACMINH
        SET TrangThai = @st, LyDoTuChoi = @reason, NguoiDuyet = @adminId, NgayDuyet = GETDATE()
        WHERE Id = @id
      `);

    if (action === 'APPROVE') {
      // Upgrade role & bump permission version while preserving ALL tenant history!
      await pool
        .request()
        .input('uid', sql.Int, item.MaNguoiDung)
        .input('phone', sql.VarChar, item.SoDienThoaiLienHe || null)
        .query(`
          UPDATE NGUOIDUNG
          SET VaiTro = 'CHUTRO',
              SoDienThoai = COALESCE(@phone, SoDienThoai),
              PhienBanQuyen = PhienBanQuyen + 1,
              NgayCapNhat = GETDATE()
          WHERE MaNguoiDung = @uid
        `);

      await pool
        .request()
        .input('uid', sql.Int, item.MaNguoiDung)
        .input('cccd', sql.VarChar, item.SoCCCD || null)
        .query(`
          IF EXISTS (SELECT 1 FROM CHUTRO WHERE MaNguoiDung = @uid)
            UPDATE CHUTRO SET SoCCCD = COALESCE(@cccd, SoCCCD), DaXacMinh = 1, NgayXacMinh = GETDATE() WHERE MaNguoiDung = @uid
          ELSE
            INSERT INTO CHUTRO (MaNguoiDung, SoCCCD, DaXacMinh, NgayXacMinh) VALUES (@uid, @cccd, 1, GETDATE())
        `);
    }

    await pool
      .request()
      .input('id', sql.Int, item.MaNguoiDung)
      .input('cu', sql.VarChar, 'SINHVIEN')
      .input('moi', sql.VarChar, action === 'APPROVE' ? 'CHUTRO' : 'TU_CHOI_CHUTRO')
      .input('adminId', sql.Int, req.user.userId)
      .input('lyDo', sql.NVarChar, cleanReason || 'Quản trị viên duyệt yêu cầu nâng cấp tài khoản chủ trọ')
      .query(`
        INSERT INTO LICHSUTRANGTHAI (LoaiDoiTuong, MaDoiTuong, TrangThaiCu, TrangThaiMoi, NguoiThucHien, LyDo)
        VALUES ('YEUCAU_CHUTRO', @id, @cu, @moi, @adminId, @lyDo)
      `);

    await pool
      .request()
      .input('uid', sql.Int, item.MaNguoiDung)
      .input('tieuDe', sql.NVarChar, action === 'APPROVE' ? 'Tài khoản đã được cấp quyền chủ trọ' : 'Yêu cầu làm chủ trọ chưa được duyệt')
      .input(
        'noiDung',
        sql.NVarChar,
        action === 'APPROVE'
          ? 'Yêu cầu chuyển sang tài khoản chủ trọ đã được duyệt. Bạn có thể vào Kênh chủ trọ để đăng phòng.'
          : `Yêu cầu làm chủ trọ bị từ chối. Lý do: ${cleanReason}`
      )
      .input('link', sql.NVarChar, action === 'APPROVE' ? '/landlord' : '/profile')
      .query(`
        INSERT INTO THONGBAO (MaNguoiDung, LoaiThongBao, TieuDe, NoiDung, DuongDan)
        VALUES (@uid, 'XAC_MINH', @tieuDe, @noiDung, @link)
      `);

    return res.json({
      success: true,
      status: newStatus,
      message: action === 'APPROVE' ? 'Đã duyệt và cấp quyền chủ trọ cho tài khoản.' : 'Đã từ chối yêu cầu làm chủ trọ.',
    });
  } catch (err) {
    console.error('[Moderate Landlord Request Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa xử lý được yêu cầu làm chủ trọ.' });
  }
});

/**
 * 5. GET /api/admin/users
 */
router.get('/users', async (req, res) => {
  try {
    const pool = await getPool();
    const { role, status, search } = req.query;
    const reqSql = pool.request();
    let where = 'WHERE 1=1';

    if (role) {
      where += ' AND VaiTro = @role';
      reqSql.input('role', sql.VarChar, role);
    }
    if (status) {
      where += ' AND TrangThai = @status';
      reqSql.input('status', sql.VarChar, status);
    }
    if (search) {
      where += ' AND (HoTen LIKE @q OR Email LIKE @q OR CAST(MaNguoiDung AS VARCHAR) LIKE @q)';
      reqSql.input('q', sql.NVarChar, `%${String(search).trim()}%`);
    }

    const result = await reqSql.query(`
      SELECT MaNguoiDung, HoTen, Email, SoDienThoai, VaiTro, LoaiHoSo, TrangThai, EmailXacMinh, NgayTao
      FROM NGUOIDUNG
      ${where}
      ORDER BY NgayTao DESC
    `);

    return res.json({ success: true, users: result.recordset });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa tải được danh sách tài khoản.' });
  }
});

/**
 * 6. PUT /api/admin/users/:id/status
 * Lock or unlock account with reason & audit trail.
 */
router.put('/users/:id/status', async (req, res) => {
  try {
    const userId = parseInt(req.params.id, 10);
    const { status, reason } = req.body; // HOAT_DONG | KHOA
    const cleanReason = String(reason || '').trim();

    if (!['HOAT_DONG', 'KHOA'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Trạng thái tài khoản không hợp lệ.' });
    }
    if (userId === req.user.userId) {
      return res.status(400).json({ success: false, message: 'Không thể tự khóa tài khoản quản trị đang đăng nhập.' });
    }

    const pool = await getPool();
    const cur = await pool.request().input('id', sql.Int, userId).query('SELECT TrangThai FROM NGUOIDUNG WHERE MaNguoiDung = @id');
    if (cur.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy tài khoản.' });
    }

    await pool
      .request()
      .input('id', sql.Int, userId)
      .input('st', sql.VarChar, status)
      .query(`
        UPDATE NGUOIDUNG
        SET TrangThai = @st, PhienBanQuyen = PhienBanQuyen + 1, NgayCapNhat = GETDATE()
        WHERE MaNguoiDung = @id
      `);

    await pool
      .request()
      .input('id', sql.Int, userId)
      .input('cu', sql.VarChar, cur.recordset[0].TrangThai)
      .input('moi', sql.VarChar, status)
      .input('adminId', sql.Int, req.user.userId)
      .input('lyDo', sql.NVarChar, cleanReason || (status === 'KHOA' ? 'Khóa tài khoản theo kiểm duyệt' : 'Mở khóa tài khoản'))
      .query(`
        INSERT INTO LICHSUTRANGTHAI (LoaiDoiTuong, MaDoiTuong, TrangThaiCu, TrangThaiMoi, NguoiThucHien, LyDo)
        VALUES ('NGUOIDUNG', @id, @cu, @moi, @adminId, @lyDo)
      `);

    return res.json({
      success: true,
      message: status === 'KHOA' ? 'Đã khóa tài khoản thành công.' : 'Đã mở khóa tài khoản.',
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa cập nhật được trạng thái tài khoản.' });
  }
});

/**
 * 7. GET /api/admin/reports & PUT /api/admin/reports/:id
 */
router.get('/reports', async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`
      SELECT b.*, u.HoTen AS TenNguoiBaoCao, u.Email AS EmailNguoiBaoCao,
             t.TieuDe AS TenTinDang, t.TrangThai AS TrangThaiTin
      FROM BAOCAOVIPHAM b
      JOIN NGUOIDUNG u ON b.NguoiBaoCao = u.MaNguoiDung
      LEFT JOIN TINDANG t ON b.LoaiDoiTuong = 'TINDANG' AND b.MaDoiTuong = t.MaTin
      ORDER BY CASE WHEN b.TrangThai = 'CHO_XU_LY' THEN 0 ELSE 1 END, b.NgayTao DESC
    `);
    return res.json({ success: true, reports: result.recordset });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa tải được danh sách báo cáo vi phạm.' });
  }
});

router.put('/reports/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { status, ketQua } = req.body;
    if (!['CHO_XU_LY', 'DA_XU_LY', 'TU_CHOI'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Trạng thái xử lý không hợp lệ.' });
    }
    const cleanNote = String(ketQua || '').trim() || null;
    const pool = await getPool();

    const cur = await pool.request().input('id', sql.Int, id).query('SELECT * FROM BAOCAOVIPHAM WHERE MaBaoCao = @id');
    if (cur.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy báo cáo.' });
    }
    const reportRow = cur.recordset[0];

    await pool
      .request()
      .input('id', sql.Int, id)
      .input('st', sql.VarChar, status)
      .input('kq', sql.NVarChar, cleanNote)
      .input('adminId', sql.Int, req.user.userId)
      .query(`
        UPDATE BAOCAOVIPHAM
        SET TrangThai = @st, GhiChuXuLy = @kq, NguoiXuLy = @adminId, NgayXuLy = GETDATE()
        WHERE MaBaoCao = @id
      `);

    if (status === 'DA_XU_LY' || status === 'TU_CHOI') {
      await pool
        .request()
        .input('uid', sql.Int, reportRow.NguoiBaoCao)
        .input('title', sql.NVarChar, status === 'DA_XU_LY' ? `Đã xử lý báo cáo #${id}` : `Phản hồi báo cáo #${id}`)
        .input('body', sql.NVarChar, cleanNote || (status === 'DA_XU_LY' ? 'Quản trị viên đã kiểm tra và xử lý báo cáo của bạn.' : 'Báo cáo chưa đủ căn cứ xử lý vi phạm.'))
        .input('link', sql.NVarChar, reportRow.LoaiDoiTuong === 'TINDANG' ? `/rooms/${reportRow.MaDoiTuong}` : '/')
        .query(`
          INSERT INTO THONGBAO (MaNguoiDung, TieuDe, NoiDung, LoaiThongBao, DuongDan)
          VALUES (@uid, @title, @body, 'HE_THONG', @link)
        `);
    }

    return res.json({
      success: true,
      message: status === 'DA_XU_LY' ? 'Đã đánh dấu xử lý xong báo cáo vi phạm.' : 'Đã đóng báo cáo vi phạm.',
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa cập nhật được báo cáo.' });
  }
});

router.get('/configs', async (req, res) => {
  try {
    const pool = await getPool();
    const resCfg = await pool.request().query('SELECT MaCauHinh, GiaTri, MoTa FROM CAUHINHHETHONG ORDER BY MaCauHinh');
    const items = resCfg.recordset;

    return res.json({
      success: true,
      groups: {
        pricing: items.filter((i) => i.MaCauHinh.startsWith('PRICE_') || i.MaCauHinh.startsWith('VOUCHER_')),
        roommates: items.filter((i) => i.MaCauHinh.startsWith('WEIGHT_ROOMMATE_') || i.MaCauHinh.startsWith('INVITATION_')),
        chatbot: items.filter((i) => i.MaCauHinh.startsWith('AI_DAILY_LIMIT_')),
        general: items.filter(
          (i) =>
            !i.MaCauHinh.startsWith('PRICE_') &&
            !i.MaCauHinh.startsWith('VOUCHER_') &&
            !i.MaCauHinh.startsWith('WEIGHT_ROOMMATE_') &&
            !i.MaCauHinh.startsWith('INVITATION_') &&
            !i.MaCauHinh.startsWith('AI_DAILY_LIMIT_')
        ),
      },
      configs: items,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa tải được cấu hình hệ thống.' });
  }
});

router.put('/configs', async (req, res) => {
  try {
    const updates = req.body.configs;
    if (!Array.isArray(updates) || updates.length === 0) {
      return res.status(400).json({ success: false, message: 'Không có cấu hình nào để cập nhật.' });
    }
    const pool = await getPool();
    for (const item of updates) {
      if (!item.MaCauHinh || item.GiaTri === undefined) continue;
      await pool
        .request()
        .input('key', sql.VarChar, String(item.MaCauHinh))
        .input('val', sql.NVarChar, String(item.GiaTri))
        .query('UPDATE CAUHINHHETHONG SET GiaTri = @val WHERE MaCauHinh = @key');
    }
    return res.json({ success: true, message: 'Đã lưu cấu hình hệ thống.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa lưu được cấu hình.' });
  }
});

/**
 * 9. GET /api/admin/audit-logs
 */
router.get('/audit-logs', async (req, res) => {
  try {
    const pool = await getPool();
    const resLogs = await pool.request().query(`
      SELECT TOP 100 l.*, u.HoTen AS TenNguoiThucHien
      FROM LICHSUTRANGTHAI l
      LEFT JOIN NGUOIDUNG u ON l.NguoiThucHien = u.MaNguoiDung
      ORDER BY l.NgayTao DESC
    `);
    return res.json({ success: true, logs: resLogs.recordset });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa tải được nhật ký kiểm duyệt.' });
  }
});

/**
 * 10. GET /api/admin/statistics
 * Real SQL counts only — never fabricates revenue or fake stats.
 */
router.get('/statistics', async (req, res) => {
  try {
    const pool = await getPool();

    const usersRes = await pool.request().query(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN VaiTro = 'SINHVIEN' THEN 1 ELSE 0 END) AS tenant,
        SUM(CASE WHEN VaiTro = 'CHUTRO' THEN 1 ELSE 0 END) AS landlord,
        SUM(CASE WHEN VaiTro = 'QUANTRIVIEN' THEN 1 ELSE 0 END) AS admin,
        SUM(CASE WHEN TrangThai = 'KHOA' THEN 1 ELSE 0 END) AS locked
      FROM NGUOIDUNG
    `);

    const listingsRes = await pool.request().query(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN TrangThai = 'DA_DUYET' AND PhongTrong = 1 THEN 1 ELSE 0 END) AS available,
        SUM(CASE WHEN TrangThai = 'DA_DUYET' THEN 1 ELSE 0 END) AS approved,
        SUM(CASE WHEN TrangThai = 'CHO_DUYET' THEN 1 ELSE 0 END) AS pending,
        SUM(CASE WHEN TrangThai = 'BI_TU_CHOI' THEN 1 ELSE 0 END) AS rejected,
        SUM(CASE WHEN TrangThai = 'VI_PHAM' THEN 1 ELSE 0 END) AS violation
      FROM TINDANG
    `);

    const landlordReqRes = await pool
      .request()
      .query("SELECT COUNT(*) AS pending FROM YEUCAUXACMINH WHERE LoaiXacMinh = 'CHUTRO' AND TrangThai = 'CHO_DUYET'");

    const voucherRes = await pool.request().query(`
      SELECT
        (SELECT COUNT(*) FROM CHUONGTRINHUUDAI WHERE TrangThai = 'CHO_DUYET') AS pendingCampaigns,
        (SELECT COUNT(*) FROM CHUONGTRINHUUDAI WHERE TrangThai = 'DANG_HOAT_DONG') AS activeCampaigns,
        (SELECT COUNT(*) FROM YEUCAUUUDAI WHERE TrangThai = 'TRANH_CHAP') AS openDisputes,
        (SELECT COUNT(*) FROM YEUCAUUUDAI WHERE TrangThai = 'DA_DUNG') AS usedClaims,
        (SELECT COALESCE(SUM(SoTienGiam), 0) FROM YEUCAUUUDAI WHERE TrangThai = 'DA_DUNG') AS confirmedDiscountVnd
    `);

    const apptRes = await pool.request().query('SELECT COUNT(*) AS total FROM LICHXEMPHONG');

    const areaDistRes = await pool.request().query(`
      SELECT kv.TenKhuVuc AS name, COUNT(t.MaTin) AS value
      FROM KHUVUC kv
      LEFT JOIN TINDANG t ON kv.MaKhuVuc = t.MaKhuVuc AND t.TrangThai = 'DA_DUYET'
      GROUP BY kv.TenKhuVuc
      HAVING COUNT(t.MaTin) > 0
      ORDER BY value DESC
    `);

    return res.json({
      success: true,
      data: {
        users: usersRes.recordset[0],
        listings: listingsRes.recordset[0],
        pendingLandlordRequests: landlordReqRes.recordset[0].pending || 0,
        vouchers: voucherRes.recordset[0],
        totalAppointments: apptRes.recordset[0].total || 0,
        areaDistribution: areaDistRes.recordset,
      },
    });
  } catch (err) {
    console.error('[Admin Stats Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa tải được số liệu quản trị.' });
  }
});

module.exports = router;

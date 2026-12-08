const express = require('express');
const { getPool, sql } = require('../config/db');
const { authenticateToken, requireRoles } = require('../middleware/auth');
const { handleListingViolationForVouchers } = require('../services/voucherService');
const { syncDatabaseAndAiData } = require('../../scripts/syncDatabaseAndAiData');
const {
  isGoogleApiKeyConfigured,
  getGoogleConfigSummary,
  generateChatCompletion,
} = require('../services/llmAdapter');
const { saveGoogleApiKeyToConfigFile } = require('../config/googleAiKey');
const { CHATBOT_PERSONA_AND_TONE } = require('../ai/safestayAiTrainingData');

const router = express.Router();

router.use(authenticateToken, requireRoles('QUANTRIVIEN'));

// 1. DANH SÁCH & KIỂM DUYỆT TIN ĐĂNG PHÒNG TRỌ
router.get('/listings', async (req, res) => {
  try {
    const pool = await getPool();
    const { status, region, province, search } = req.query;
    const reqSql = pool.request();
    let where = 'WHERE 1=1';

    if (status) {
      where += ' AND t.TrangThai = @status';
      reqSql.input('status', sql.VarChar, status);
    }
    if (region && ['BAC', 'TRUNG', 'NAM'].includes(String(region).toUpperCase())) {
      where += " AND COALESCE(kv.Mien, 'BAC') = @region";
      reqSql.input('region', sql.VarChar, String(region).toUpperCase());
    }
    if (province) {
      where += ' AND kv.TinhThanh = @province';
      reqSql.input('province', sql.NVarChar, String(province).trim());
    }
    if (search) {
      where += ' AND (CAST(t.MaTin AS VARCHAR) LIKE @q OR t.TieuDe LIKE @q OR u.HoTen LIKE @q OR t.DiaChiChiTiet LIKE @q)';
      reqSql.input('q', sql.NVarChar, `%${String(search).trim()}%`);
    }

    const result = await reqSql.query(`
      SELECT t.*, lp.TenLoaiPhong, kv.TenKhuVuc, kv.TinhThanh, COALESCE(kv.Mien, 'BAC') AS Mien,
             u.HoTen AS TenChuTro, u.Email AS EmailChuTro, u.SoDienThoai AS SdtChuTro,
             (SELECT COUNT(*) FROM HINHANHTIN WHERE MaTin = t.MaTin) AS SoAnh,
             (SELECT TOP 1 DuongDan FROM HINHANHTIN WHERE MaTin = t.MaTin ORDER BY LaAnhChinh DESC, ThuTu ASC) AS AnhChinh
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
    return res.status(500).json({ success: false, message: 'Chưa tải được danh sách tin phòng.' });
  }
});

router.put('/listings/:id/moderate', async (req, res) => {
  try {
    const maTin = parseInt(req.params.id, 10);
    const { action, reason } = req.body;
    const cleanReason = String(reason || '').trim();

    if (!['APPROVE', 'REJECT', 'HIDE_VIOLATION', 'TEMP_HIDE'].includes(action)) {
      return res.status(400).json({ success: false, message: 'Thao tác kiểm duyệt không hợp lệ.' });
    }
    if ((action === 'REJECT' || action === 'HIDE_VIOLATION' || action === 'TEMP_HIDE') && cleanReason.length < 3) {
      return res.status(400).json({ success: false, message: 'Cần ghi rõ lý do trước khi từ chối hoặc ẩn tin.' });
    }

    const pool = await getPool();
    const curRes = await pool
      .request()
      .input('id', sql.Int, maTin)
      .query(`
        SELECT t.MaTin, t.MaChutro, t.TieuDe, t.TrangThai,
               u.TrangThai AS TrangThaiChuTro,
               (SELECT COUNT(*) FROM HINHANHTIN WHERE MaTin = t.MaTin) AS SoAnh
        FROM TINDANG t
        LEFT JOIN NGUOIDUNG u ON t.MaChutro = u.MaNguoiDung
        WHERE t.MaTin = @id
      `);

    if (curRes.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy tin đăng.' });
    }

    const room = curRes.recordset[0];
    if (action === 'APPROVE') {
      if (room.TrangThaiChuTro === 'KHOA') {
        return res.status(400).json({ success: false, message: 'Tài khoản chủ trọ đang bị khóa, không thể duyệt công khai tin này.' });
      }
      if ((room.SoAnh || 0) < 3) {
        return res.status(400).json({ success: false, message: 'Tin chưa đủ tối thiểu 3 ảnh thực tế nên chưa thể duyệt công khai.' });
      }
    }

    const newStatus =
      action === 'APPROVE'
        ? 'DA_DUYET'
        : action === 'REJECT'
        ? 'BI_TU_CHOI'
        : action === 'TEMP_HIDE'
        ? 'TAM_AN'
        : 'VI_PHAM';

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

    await pool
      .request()
      .input('id', sql.Int, maTin)
      .input('cu', sql.VarChar, room.TrangThai)
      .input('moi', sql.VarChar, newStatus)
      .input('adminId', sql.Int, req.user.userId)
      .input('lyDo', sql.NVarChar, cleanReason || 'Duyệt hiển thị công khai (thời hạn 30 ngày kể từ lúc duyệt)')
      .query(`
        INSERT INTO LICHSUTRANGTHAI (LoaiDoiTuong, MaDoiTuong, TrangThaiCu, TrangThaiMoi, NguoiThucHien, LyDo)
        VALUES ('TINDANG', @id, @cu, @moi, @adminId, @lyDo)
      `);

    let voucherImpact = null;
    if (action === 'HIDE_VIOLATION') {
      voucherImpact = await handleListingViolationForVouchers(pool, maTin, req.user.userId, cleanReason);
    }

    await pool
      .request()
      .input('uid', sql.Int, room.MaChutro)
      .input('tieuDe', sql.NVarChar, action === 'APPROVE' ? 'Tin đăng đã được duyệt' : 'Tin đăng cần chỉnh sửa / đã tạm ẩn')
      .input(
        'noiDung',
        sql.NVarChar,
        action === 'APPROVE'
          ? `Tin "${room.TieuDe}" đã được duyệt hiển thị công khai trong 30 ngày.`
          : `Tin "${room.TieuDe}" chuyển sang trạng thái ${newStatus}. Lý do: ${cleanReason}`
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
          ? 'Đã duyệt công khai tin đăng (hiệu lực 30 ngày).'
          : action === 'REJECT'
          ? 'Đã trả tin kèm lý do để chủ nhà bổ sung.'
          : 'Đã ẩn tin khỏi danh sách tìm kiếm công khai.',
    });
  } catch (err) {
    console.error('[Moderate Listing Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa xử lý được thao tác duyệt tin.' });
  }
});

// 2. XÁC MINH HỒ SƠ CHỦ TRỌ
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
    return res.status(500).json({ success: false, message: 'Chưa tải được hồ sơ đăng ký chủ trọ.' });
  }
});

router.put('/landlord-requests/:id', async (req, res) => {
  try {
    const reqId = parseInt(req.params.id, 10);
    const { action, reason } = req.body;
    const cleanReason = String(reason || '').trim();

    if (!['APPROVE', 'REJECT'].includes(action)) {
      return res.status(400).json({ success: false, message: 'Thao tác không hợp lệ.' });
    }
    if (action === 'REJECT' && cleanReason.length < 3) {
      return res.status(400).json({ success: false, message: 'Cần ghi rõ lý do từ chối hoặc mục cần bổ sung.' });
    }

    const pool = await getPool();
    const rowRes = await pool
      .request()
      .input('id', sql.Int, reqId)
      .query(`
        SELECT y.*, u.TrangThai AS TrangThaiNguoiDung
        FROM YEUCAUXACMINH y
        JOIN NGUOIDUNG u ON y.MaNguoiDung = u.MaNguoiDung
        WHERE y.Id = @id AND y.LoaiXacMinh = 'CHUTRO'
      `);

    if (rowRes.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy hồ sơ xác minh.' });
    }

    const item = rowRes.recordset[0];
    if (item.TrangThai !== 'CHO_DUYET') {
      return res.status(409).json({ success: false, message: 'Hồ sơ này đã được xử lý trước đó.' });
    }
    if (action === 'APPROVE' && item.TrangThaiNguoiDung === 'KHOA') {
      return res.status(400).json({ success: false, message: 'Tài khoản đang bị khóa, không thể cấp quyền chủ trọ.' });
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
      await pool
        .request()
        .input('uid', sql.Int, item.MaNguoiDung)
        .input('fullName', sql.NVarChar, item.HoTenChuTro || null)
        .input('phone', sql.VarChar, item.SoDienThoaiLienHe || null)
        .query(`
          UPDATE NGUOIDUNG
          SET VaiTro = 'CHUTRO',
              HoTen = COALESCE(@fullName, HoTen),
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
      .input('lyDo', sql.NVarChar, cleanReason || 'Duyệt hồ sơ cấp quyền chủ trọ')
      .query(`
        INSERT INTO LICHSUTRANGTHAI (LoaiDoiTuong, MaDoiTuong, TrangThaiCu, TrangThaiMoi, NguoiThucHien, LyDo)
        VALUES ('YEUCAU_CHUTRO', @id, @cu, @moi, @adminId, @lyDo)
      `);

    await pool
      .request()
      .input('uid', sql.Int, item.MaNguoiDung)
      .input('tieuDe', sql.NVarChar, action === 'APPROVE' ? 'Đã mở quyền đăng tin chủ trọ' : 'Hồ sơ chủ trọ cần bổ sung')
      .input(
        'noiDung',
        sql.NVarChar,
        action === 'APPROVE'
          ? 'Hồ sơ chủ trọ của bạn đã được xác nhận. Bạn có thể vào Kênh chủ trọ để đăng tin cho thuê.'
          : `Hồ sơ chủ trọ chưa được duyệt. Lý do: ${cleanReason}`
      )
      .input('link', sql.NVarChar, action === 'APPROVE' ? '/landlord' : '/profile')
      .query(`
        INSERT INTO THONGBAO (MaNguoiDung, LoaiThongBao, TieuDe, NoiDung, DuongDan)
        VALUES (@uid, 'XAC_MINH', @tieuDe, @noiDung, @link)
      `);

    return res.json({
      success: true,
      status: newStatus,
      message: action === 'APPROVE' ? 'Đã duyệt hồ sơ chủ trọ.' : 'Đã từ chối hồ sơ kèm lý do.',
    });
  } catch (err) {
    console.error('[Moderate Landlord Request Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa xử lý được hồ sơ chủ trọ.' });
  }
});

// 3. QUẢN LÝ TÀI KHOẢN THÀNH VIÊN
router.get('/users', async (req, res) => {
  try {
    const pool = await getPool();
    const { role, status, search } = req.query;
    const reqSql = pool.request();
    let where = 'WHERE 1=1';

    if (role) {
      where += ' AND u.VaiTro = @role';
      reqSql.input('role', sql.VarChar, role);
    }
    if (status) {
      where += ' AND u.TrangThai = @status';
      reqSql.input('status', sql.VarChar, status);
    }
    if (search && String(search).trim()) {
      where += ' AND (u.HoTen LIKE @q OR u.Email LIKE @q OR u.SoDienThoai LIKE @q OR u.TenDangNhap LIKE @q OR CAST(u.MaNguoiDung AS VARCHAR) LIKE @q)';
      reqSql.input('q', sql.NVarChar, `%${String(search).trim()}%`);
    }

    const result = await reqSql.query(`
      SELECT u.MaNguoiDung, u.HoTen, u.Email, u.TenDangNhap, u.SoDienThoai, u.VaiTro, u.LoaiHoSo,
             u.TrangThai, u.EmailXacMinh, u.NgayTao,
             (SELECT COUNT(*) FROM TINDANG t WHERE t.MaChutro = u.MaNguoiDung) AS SoTinDang,
             (SELECT TOP 1 LyDo FROM LICHSUTRANGTHAI l WHERE l.LoaiDoiTuong = 'NGUOIDUNG' AND l.MaDoiTuong = u.MaNguoiDung ORDER BY l.NgayTao DESC) AS GhiChuTrangThai
      FROM NGUOIDUNG u
      ${where}
      ORDER BY u.NgayTao DESC
    `);

    return res.json({ success: true, users: result.recordset });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa tải được danh sách thành viên.' });
  }
});

router.put('/users/:id/status', async (req, res) => {
  try {
    const userId = parseInt(req.params.id, 10);
    const { status, reason } = req.body;
    const cleanReason = String(reason || '').trim();

    if (!['HOAT_DONG', 'KHOA'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Trạng thái không hợp lệ.' });
    }
    if (userId === req.user.userId) {
      return res.status(400).json({ success: false, message: 'Không thể tự khóa tài khoản đang trực ca.' });
    }
    if (status === 'KHOA' && cleanReason.length < 3) {
      return res.status(400).json({ success: false, message: 'Vui lòng nhập lý do khóa tài khoản cụ thể.' });
    }

    const pool = await getPool();
    const cur = await pool.request().input('id', sql.Int, userId).query('SELECT TrangThai, VaiTro FROM NGUOIDUNG WHERE MaNguoiDung = @id');
    if (cur.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy tài khoản.' });
    }

    if (cur.recordset[0].TrangThai === status) {
      return res.json({
        success: true,
        message: status === 'KHOA' ? 'Tài khoản này đã ở trạng thái khóa.' : 'Tài khoản này đang hoạt động.',
      });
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
      .input('lyDo', sql.NVarChar, cleanReason || 'Mở lại quyền truy cập tài khoản')
      .query(`
        INSERT INTO LICHSUTRANGTHAI (LoaiDoiTuong, MaDoiTuong, TrangThaiCu, TrangThaiMoi, NguoiThucHien, LyDo)
        VALUES ('NGUOIDUNG', @id, @cu, @moi, @adminId, @lyDo)
      `);

    return res.json({
      success: true,
      message: status === 'KHOA' ? 'Đã khóa tài khoản và thu hồi phiên đăng nhập.' : 'Đã mở khóa tài khoản.',
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa cập nhật được trạng thái tài khoản.' });
  }
});

// 4. TIẾP NHẬN BÁO CÁO VI PHẠM & NGƯỠNG ƯU TIÊN
router.get('/reports', async (req, res) => {
  try {
    const pool = await getPool();
    const cfgRes = await pool
      .request()
      .query("SELECT GiaTri FROM CAUHINHHETHONG WHERE MaCauHinh = 'REPORT_PRIORITY_THRESHOLD'");
    const threshold = Math.max(2, parseInt(cfgRes.recordset[0]?.GiaTri || '3', 10) || 3);

    const result = await pool.request().query(`
      SELECT b.*, u.HoTen AS TenNguoiBaoCao, u.Email AS EmailNguoiBaoCao,
             t.TieuDe AS TenTinDang, t.TrangThai AS TrangThaiTin,
             (
               SELECT COUNT(*)
               FROM BAOCAOVIPHAM b2
               WHERE b2.LoaiDoiTuong = b.LoaiDoiTuong
                 AND b2.MaDoiTuong = b.MaDoiTuong
                 AND b2.TrangThai = 'CHO_XU_LY'
             ) AS SoBaoCaoMoCungDoiTuong
      FROM BAOCAOVIPHAM b
      JOIN NGUOIDUNG u ON b.NguoiBaoCao = u.MaNguoiDung
      LEFT JOIN TINDANG t ON b.LoaiDoiTuong = 'TINDANG' AND b.MaDoiTuong = t.MaTin
      ORDER BY
        CASE WHEN b.TrangThai = 'CHO_XU_LY' THEN 0 ELSE 1 END,
        COALESCE(b.MucDoKhan, 0) DESC,
        b.NgayTao DESC
    `);

    const reports = result.recordset.map((r) => ({
      ...r,
      UuTienXuLy:
        r.TrangThai === 'CHO_XU_LY' &&
        (Boolean(r.MucDoKhan) || Number(r.SoBaoCaoMoCungDoiTuong || 0) >= threshold),
      NguongUuTien: threshold,
    }));

    return res.json({ success: true, threshold, reports });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa tải được danh sách báo cáo.' });
  }
});

router.put('/reports/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { status, ketQua, mucDoKhan } = req.body;
    const pool = await getPool();

    const cur = await pool.request().input('id', sql.Int, id).query('SELECT * FROM BAOCAOVIPHAM WHERE MaBaoCao = @id');
    if (cur.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy hồ sơ báo cáo.' });
    }
    const reportRow = cur.recordset[0];

    if (mucDoKhan !== undefined && !status) {
      await pool
        .request()
        .input('id', sql.Int, id)
        .input('khan', sql.Bit, mucDoKhan ? 1 : 0)
        .query('UPDATE BAOCAOVIPHAM SET MucDoKhan = @khan WHERE MaBaoCao = @id');
      return res.json({ success: true, message: mucDoKhan ? 'Đã gắn cờ khẩn cấp cho vụ việc.' : 'Đã bỏ cờ khẩn cấp.' });
    }

    if (!['CHO_XU_LY', 'DA_XU_LY', 'TU_CHOI'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Trạng thái xử lý không hợp lệ.' });
    }
    const cleanNote = String(ketQua || '').trim() || null;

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

    await pool
      .request()
      .input('id', sql.Int, id)
      .input('cu', sql.VarChar, reportRow.TrangThai)
      .input('moi', sql.VarChar, status)
      .input('adminId', sql.Int, req.user.userId)
      .input('lyDo', sql.NVarChar, cleanNote || `Xử lý hồ sơ báo cáo #${id}`)
      .query(`
        INSERT INTO LICHSUTRANGTHAI (LoaiDoiTuong, MaDoiTuong, TrangThaiCu, TrangThaiMoi, NguoiThucHien, LyDo)
        VALUES ('BAOCAO', @id, @cu, @moi, @adminId, @lyDo)
      `);

    if (status === 'DA_XU_LY' || status === 'TU_CHOI') {
      await pool
        .request()
        .input('uid', sql.Int, reportRow.NguoiBaoCao)
        .input('title', sql.NVarChar, status === 'DA_XU_LY' ? `Kết quả xử lý phản ánh #${id}` : `Phản hồi báo cáo #${id}`)
        .input('body', sql.NVarChar, cleanNote || (status === 'DA_XU_LY' ? 'Ban quản trị đã kiểm tra và xử lý phản ánh của bạn.' : 'Phản ánh chưa đủ căn cứ xác nhận vi phạm.'))
        .input('link', sql.NVarChar, reportRow.LoaiDoiTuong === 'TINDANG' ? `/rooms/${reportRow.MaDoiTuong}` : '/')
        .query(`
          INSERT INTO THONGBAO (MaNguoiDung, TieuDe, NoiDung, LoaiThongBao, DuongDan)
          VALUES (@uid, @title, @body, 'HE_THONG', @link)
        `);
    }

    return res.json({
      success: true,
      message: status === 'DA_XU_LY' ? 'Đã ghi nhận kết quả xử lý báo cáo.' : 'Đã bác bỏ / đóng báo cáo.',
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa cập nhật được báo cáo.' });
  }
});

// 5. QUẢN LÝ TRƯỜNG ĐẠI HỌC 3 MIỀN & QUY ĐỊNH NỘI TRÚ QUÂN ĐỘI / CÔNG AN
router.get('/universities', async (req, res) => {
  try {
    const pool = await getPool();
    const { region, search, boardingOnly } = req.query;
    const reqSql = pool.request();
    let where = 'WHERE 1=1';

    if (region && ['BAC', 'TRUNG', 'NAM'].includes(String(region).toUpperCase())) {
      where += " AND COALESCE(Mien, 'BAC') = @region";
      reqSql.input('region', sql.VarChar, String(region).toUpperCase());
    }
    if (boardingOnly === '1') {
      where += ' AND COALESCE(NoiTruBatBuoc, 0) = 1';
    } else if (boardingOnly === '0') {
      where += ' AND COALESCE(NoiTruBatBuoc, 0) = 0';
    }
    if (search && String(search).trim()) {
      where += ' AND (TenTruong LIKE @q OR MaVietTat LIKE @q OR TinhThanh LIKE @q OR CoSo LIKE @q)';
      reqSql.input('q', sql.NVarChar, `%${String(search).trim()}%`);
    }

    const result = await reqSql.query(`
      SELECT *
      FROM TRUONGDAIHOC
      ${where}
      ORDER BY
        CASE COALESCE(Mien, 'BAC') WHEN 'BAC' THEN 1 WHEN 'TRUNG' THEN 2 ELSE 3 END,
        TinhThanh ASC,
        TenTruong ASC
    `);
    return res.json({ success: true, universities: result.recordset });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa tải được danh mục trường đại học.' });
  }
});

router.post('/universities', async (req, res) => {
  try {
    const { maVietTat, tenTruong, coSo, diaChi, tinhThanh, mien, viDo, kinhDo, loaiTruong, noiTruBatBuoc, ghiChuNoiTru } = req.body;
    if (!maVietTat || !tenTruong || !tinhThanh) {
      return res.status(400).json({ success: false, message: 'Cần nhập đủ mã viết tắt, tên trường và tỉnh/thành.' });
    }
    const pool = await getPool();
    await pool
      .request()
      .input('code', sql.VarChar, String(maVietTat).trim())
      .input('name', sql.NVarChar, String(tenTruong).trim())
      .input('campus', sql.NVarChar, String(coSo || 'Cơ sở chính').trim())
      .input('addr', sql.NVarChar, String(diaChi || tinhThanh).trim())
      .input('prov', sql.NVarChar, String(tinhThanh).trim())
      .input('mien', sql.VarChar, ['BAC', 'TRUNG', 'NAM'].includes(mien) ? mien : 'BAC')
      .input('lat', sql.Float, parseFloat(viDo) || 21.0285)
      .input('lng', sql.Float, parseFloat(kinhDo) || 105.8542)
      .input('type', sql.VarChar, ['DAN_SU', 'QUAN_DOI', 'CONG_AN'].includes(loaiTruong) ? loaiTruong : 'DAN_SU')
      .input('boarding', sql.Bit, noiTruBatBuoc ? 1 : 0)
      .input('note', sql.NVarChar, ghiChuNoiTru ? String(ghiChuNoiTru).trim() : null)
      .query(`
        INSERT INTO TRUONGDAIHOC
          (MaVietTat, TenTruong, CoSo, DiaChi, TinhThanh, Mien, ViDo, KinhDo, LoaiTruong, NoiTruBatBuoc, GhiChuNoiTru, TrangThaiHienThi)
        VALUES
          (@code, @name, @campus, @addr, @prov, @mien, @lat, @lng, @type, @boarding, @note, 1)
      `);
    return res.status(201).json({ success: true, message: 'Đã thêm trường đại học vào danh mục.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa thêm được trường (kiểm tra trùng mã viết tắt).' });
  }
});

router.put('/universities/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { noiTruBatBuoc, trangThaiHienThi, ghiChuNoiTru, loaiTruong } = req.body;
    const pool = await getPool();
    await pool
      .request()
      .input('id', sql.Int, id)
      .input('boarding', sql.Bit, noiTruBatBuoc ? 1 : 0)
      .input('visible', sql.Bit, trangThaiHienThi === undefined ? 1 : trangThaiHienThi ? 1 : 0)
      .input('type', sql.VarChar, loaiTruong || (noiTruBatBuoc ? 'QUAN_DOI' : 'DAN_SU'))
      .input('note', sql.NVarChar, ghiChuNoiTru !== undefined ? String(ghiChuNoiTru || '').trim() || null : null)
      .query(`
        UPDATE TRUONGDAIHOC
        SET NoiTruBatBuoc = @boarding,
            TrangThaiHienThi = @visible,
            LoaiTruong = @type,
            GhiChuNoiTru = COALESCE(@note, GhiChuNoiTru)
        WHERE MaTruong = @id
      `);
    return res.json({ success: true, message: 'Đã cập nhật quy định trường đại học.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa cập nhật được trường đại học.' });
  }
});

// 6. QUẢN LÝ KHU VỰC & ĐIỂM NGẬP
router.get('/areas', async (req, res) => {
  try {
    const pool = await getPool();
    const areas = await pool.request().query(`
      SELECT kv.*,
             (SELECT COUNT(*) FROM TINDANG t WHERE t.MaKhuVuc = kv.MaKhuVuc AND t.TrangThai = 'DA_DUYET') AS SoPhongDangMo
      FROM KHUVUC kv
      ORDER BY CASE COALESCE(kv.Mien, 'BAC') WHEN 'BAC' THEN 1 WHEN 'TRUNG' THEN 2 ELSE 3 END, kv.TinhThanh, kv.TenKhuVuc
    `);
    const floods = await pool.request().query('SELECT * FROM KHUYENVUNGNGAP ORDER BY NgayTao DESC');
    return res.json({ success: true, areas: areas.recordset, floodPoints: floods.recordset });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa tải được danh mục khu vực.' });
  }
});

router.post('/areas', async (req, res) => {
  try {
    const { tenKhuVuc, quanHuyen, tinhThanh, mien } = req.body;
    if (!tenKhuVuc || !quanHuyen || !tinhThanh) {
      return res.status(400).json({ success: false, message: 'Cần nhập đủ tên khu vực, quận/huyện và tỉnh/thành.' });
    }
    const pool = await getPool();
    await pool
      .request()
      .input('name', sql.NVarChar, String(tenKhuVuc).trim())
      .input('dist', sql.NVarChar, String(quanHuyen).trim())
      .input('prov', sql.NVarChar, String(tinhThanh).trim())
      .input('mien', sql.VarChar, ['BAC', 'TRUNG', 'NAM'].includes(mien) ? mien : 'BAC')
      .query('INSERT INTO KHUVUC (TenKhuVuc, QuanHuyen, TinhThanh, Mien) VALUES (@name, @dist, @prov, @mien)');
    return res.status(201).json({ success: true, message: 'Đã thêm khu vực mới.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa thêm được khu vực.' });
  }
});

// 7. KHO TRI THỨC TƯ VẤN (TRAIN CHATBOT) & ĐỒNG BỘ DỮ LIỆU
router.get('/knowledge', async (req, res) => {
  try {
    const pool = await getPool();
    const kb = await pool.request().query('SELECT * FROM KHOTRITHUC ORDER BY KichHoat DESC, MaTriThuc DESC');
    return res.json({
      success: true,
      googleKeyActive: isGoogleApiKeyConfigured(),
      googleConfig: getGoogleConfigSummary(),
      keyFileHint: 'backend/src/config/googleAiKey.js',
      trainFileHint: 'backend/src/ai/safestayAiTrainingData.js',
      articles: kb.recordset,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa tải được kho tri thức tư vấn.' });
  }
});

router.put('/gemini-config', async (req, res) => {
  try {
    const { apiKey, model, temperature } = req.body;
    const payload = {};
    if (apiKey !== undefined) payload.apiKey = String(apiKey || '').trim();
    if (model) payload.model = String(model).trim();
    if (temperature !== undefined) payload.temperature = parseFloat(temperature);

    saveGoogleApiKeyToConfigFile(payload);
    const summary = getGoogleConfigSummary();
    return res.json({
      success: true,
      googleKeyActive: summary.configured,
      googleConfig: summary,
      message: summary.configured
        ? `Đã lưu Gemini API Key (${summary.maskedKey}) vào googleAiKey.js và kích hoạt ngay cho Chatbot.`
        : 'Đã xóa khóa Gemini khỏi googleAiKey.js (Chatbot chuyển sang bộ trả lời huấn luyện nội bộ).',
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa lưu được cấu hình Gemini API Key.' });
  }
});

router.post('/gemini-test', async (req, res) => {
  try {
    const { apiKey, model, temperature, sampleMessage } = req.body;
    const override = { provider: 'gemini' };
    if (apiKey && String(apiKey).trim()) override.geminiApiKey = String(apiKey).trim();
    if (model) override.geminiModel = String(model).trim();
    if (temperature !== undefined && Number.isFinite(parseFloat(temperature))) {
      override.temperature = parseFloat(temperature);
    }

    const result = await generateChatCompletion({
      systemPrompt: CHATBOT_PERSONA_AND_TONE,
      userMessage:
        String(sampleMessage || '').trim() ||
        'Em là tân sinh viên mới lên nhập học còn bỡ ngỡ quá, anh chị dặn em vài điều quan trọng nhất khi đi xem phòng trọ nhé!',
      configOverride: override,
    });

    if (!result.ok) {
      const codeMap = {
        MISSING_KEY: 'Chưa có Gemini API Key. Hãy dán mã bắt đầu bằng "AIza..." vào ô API Key trước khi test.',
        AUTH_ERROR: 'Gemini API Key không hợp lệ hoặc chưa bật quyền Generative Language API trên Google AI Studio.',
        RATE_LIMIT: 'Key hợp lệ nhưng đang chạm giới hạn lượt gọi phút (429) của gói miễn phí Google AI Studio. Đợi vài chục giây rồi thử lại.',
        TIMEOUT: 'Quá thời gian phản hồi từ máy chủ Google.',
      };
      return res.status(400).json({
        success: false,
        errorCode: result.errorCode,
        message: codeMap[result.errorCode] || `Kết nối Gemini chưa thành công (${result.errorCode || 'ERROR'}).`,
      });
    }

    return res.json({
      success: true,
      model: result.model || model || 'gemini-2.5-flash',
      reply: result.text,
      message: `Kết nối Google Gemini (${result.model || 'gemini'}) thành công!`,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa kiểm tra được kết nối Gemini.' });
  }
});

router.post('/knowledge', async (req, res) => {
  try {
    const { chuDe, tieuDe, noiDung, tuKhoa } = req.body;
    if (!String(tieuDe || '').trim() || !String(noiDung || '').trim()) {
      return res.status(400).json({ success: false, message: 'Không thể lưu mục hướng dẫn khi tiêu đề hoặc nội dung đang trống.' });
    }
    const pool = await getPool();
    await pool
      .request()
      .input('chuDe', sql.NVarChar, String(chuDe || 'HUONG_DAN_CHUNG').trim())
      .input('tieuDe', sql.NVarChar, String(tieuDe).trim())
      .input('noiDung', sql.NVarChar, String(noiDung).trim())
      .input('tuKhoa', sql.NVarChar, String(tuKhoa || '').trim())
      .query('INSERT INTO KHOTRITHUC (ChuDe, TieuDe, NoiDung, TuKhoa, KichHoat) VALUES (@chuDe, @tieuDe, @noiDung, @tuKhoa, 1)');
    return res.status(201).json({ success: true, message: 'Đã thêm mục tri thức huấn luyện mới.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa thêm được bài hướng dẫn.' });
  }
});

router.put('/knowledge/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { chuDe, tieuDe, noiDung, tuKhoa, kichHoat } = req.body;
    if (tieuDe !== undefined && !String(tieuDe).trim()) {
      return res.status(400).json({ success: false, message: 'Tiêu đề bài hướng dẫn không được để trống.' });
    }
    if (noiDung !== undefined && !String(noiDung).trim()) {
      return res.status(400).json({ success: false, message: 'Nội dung bài hướng dẫn không được để trống.' });
    }
    const pool = await getPool();
    await pool
      .request()
      .input('id', sql.Int, id)
      .input('chuDe', sql.NVarChar, chuDe !== undefined ? String(chuDe).trim() : null)
      .input('tieuDe', sql.NVarChar, tieuDe !== undefined ? String(tieuDe).trim() : null)
      .input('noiDung', sql.NVarChar, noiDung !== undefined ? String(noiDung).trim() : null)
      .input('tuKhoa', sql.NVarChar, tuKhoa !== undefined ? String(tuKhoa).trim() : null)
      .input('active', sql.Bit, kichHoat === undefined ? null : kichHoat ? 1 : 0)
      .query(`
        UPDATE KHOTRITHUC
        SET ChuDe = COALESCE(@chuDe, ChuDe),
            TieuDe = COALESCE(@tieuDe, TieuDe),
            NoiDung = COALESCE(@noiDung, NoiDung),
            TuKhoa = COALESCE(@tuKhoa, TuKhoa),
            KichHoat = COALESCE(@active, KichHoat)
        WHERE MaTriThuc = @id
      `);
    return res.json({ success: true, message: 'Đã cập nhật bài tri thức tư vấn.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa cập nhật được bài tri thức.' });
  }
});

router.delete('/knowledge/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const pool = await getPool();
    await pool.request().input('id', sql.Int, id).query('DELETE FROM KHOTRITHUC WHERE MaTriThuc = @id');
    return res.json({ success: true, message: 'Đã xóa mục tri thức.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa xóa được mục tri thức.' });
  }
});

router.post('/sync-training-data', async (req, res) => {
  try {
    const summary = await syncDatabaseAndAiData();
    return res.json({
      success: true,
      summary,
      message: 'Đã đồng bộ dữ liệu trường đại học 3 miền, phòng trọ mẫu và file huấn luyện vào SQL Server.',
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa đồng bộ được dữ liệu: ' + err.message });
  }
});

// 8. CẤU HÌNH HẠN MỨC & THAM SỐ HỆ THỐNG (KIỂM TRA SỐ NGUYÊN DƯƠNG CHẶT CHẼ)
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
      return res.status(400).json({ success: false, message: 'Không có tham số nào để lưu.' });
    }

    for (const item of updates) {
      const key = String(item.MaCauHinh || '');
      const rawVal = String(item.GiaTri ?? '').trim();
      if (key.startsWith('AI_DAILY_LIMIT_') || key.startsWith('INVITATION_') || key === 'REPORT_PRIORITY_THRESHOLD') {
        if (!/^\d+$/.test(rawVal) || parseInt(rawVal, 10) <= 0) {
          return res.status(400).json({
            success: false,
            message: `Tham số ${key} chỉ nhận số nguyên dương lớn hơn 0.`,
          });
        }
      }
      if (key.startsWith('WEIGHT_ROOMMATE_') || key.startsWith('PRICE_')) {
        const num = Number(rawVal);
        if (!Number.isFinite(num) || num < 0) {
          return res.status(400).json({
            success: false,
            message: `Tham số ${key} không được nhận số âm.`,
          });
        }
      }
    }

    const pool = await getPool();
    for (const item of updates) {
      if (!item.MaCauHinh || item.GiaTri === undefined) continue;
      await pool
        .request()
        .input('key', sql.VarChar, String(item.MaCauHinh))
        .input('val', sql.NVarChar, String(item.GiaTri).trim())
        .query('UPDATE CAUHINHHETHONG SET GiaTri = @val WHERE MaCauHinh = @key');
    }
    return res.json({ success: true, message: 'Đã lưu cấu hình vận hành.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa lưu được cấu hình.' });
  }
});

// 9. NHẬT KÝ CA TRỰC
router.get('/audit-logs', async (req, res) => {
  try {
    const pool = await getPool();
    const resLogs = await pool.request().query(`
      SELECT TOP 150 l.*, u.HoTen AS TenNguoiThucHien
      FROM LICHSUTRANGTHAI l
      LEFT JOIN NGUOIDUNG u ON l.NguoiThucHien = u.MaNguoiDung
      ORDER BY l.NgayTao DESC
    `);
    return res.json({ success: true, logs: resLogs.recordset });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa tải được nhật ký ca trực.' });
  }
});

// 10. THỐNG KÊ VẬN HÀNH (TOÀN THỜI GIAN · THÁNG NÀY · LỌC KHOẢNG NGÀY)
router.get('/statistics', async (req, res) => {
  try {
    const { fromDate, toDate } = req.query;
    if (fromDate && toDate && new Date(fromDate) > new Date(toDate)) {
      return res.status(400).json({
        success: false,
        message: 'Khoảng ngày chưa hợp lệ: ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc.',
      });
    }

    const pool = await getPool();

    const usersRes = await pool.request().query(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN VaiTro = 'SINHVIEN' THEN 1 ELSE 0 END) AS tenant,
        SUM(CASE WHEN VaiTro = 'CHUTRO' THEN 1 ELSE 0 END) AS landlord,
        SUM(CASE WHEN VaiTro = 'QUANTRIVIEN' THEN 1 ELSE 0 END) AS admin,
        SUM(CASE WHEN TrangThai = 'KHOA' THEN 1 ELSE 0 END) AS locked,
        SUM(CASE WHEN YEAR(NgayTao) = YEAR(GETDATE()) AND MONTH(NgayTao) = MONTH(GETDATE()) THEN 1 ELSE 0 END) AS newThisMonth,
        SUM(CASE WHEN CAST(NgayTao AS DATE) = CAST(GETDATE() AS DATE) THEN 1 ELSE 0 END) AS newToday
      FROM NGUOIDUNG
    `);

    const listingsRes = await pool.request().query(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN TrangThai = 'DA_DUYET' AND PhongTrong = 1 THEN 1 ELSE 0 END) AS available,
        SUM(CASE WHEN TrangThai = 'DA_DUYET' THEN 1 ELSE 0 END) AS approved,
        SUM(CASE WHEN TrangThai = 'CHO_DUYET' THEN 1 ELSE 0 END) AS pending,
        SUM(CASE WHEN TrangThai = 'BI_TU_CHOI' THEN 1 ELSE 0 END) AS rejected,
        SUM(CASE WHEN TrangThai = 'VI_PHAM' THEN 1 ELSE 0 END) AS violation,
        SUM(CASE WHEN YEAR(NgayTao) = YEAR(GETDATE()) AND MONTH(NgayTao) = MONTH(GETDATE()) THEN 1 ELSE 0 END) AS newThisMonth
      FROM TINDANG
    `);

    const landlordReqRes = await pool
      .request()
      .query("SELECT COUNT(*) AS pending FROM YEUCAUXACMINH WHERE LoaiXacMinh = 'CHUTRO' AND TrangThai = 'CHO_DUYET'");

    const reportsStatRes = await pool.request().query(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN TrangThai = 'CHO_XU_LY' THEN 1 ELSE 0 END) AS openReports,
        SUM(CASE WHEN TrangThai = 'DA_XU_LY' THEN 1 ELSE 0 END) AS resolvedReports,
        SUM(CASE WHEN TrangThai = 'TU_CHOI' THEN 1 ELSE 0 END) AS dismissedReports
      FROM BAOCAOVIPHAM
    `);

    const uniStatRes = await pool.request().query(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN COALESCE(Mien, 'BAC') = 'BAC' THEN 1 ELSE 0 END) AS north,
        SUM(CASE WHEN COALESCE(Mien, 'BAC') = 'TRUNG' THEN 1 ELSE 0 END) AS central,
        SUM(CASE WHEN COALESCE(Mien, 'BAC') = 'NAM' THEN 1 ELSE 0 END) AS south,
        SUM(CASE WHEN COALESCE(NoiTruBatBuoc, 0) = 1 THEN 1 ELSE 0 END) AS boardingOnly
      FROM TRUONGDAIHOC
      WHERE TrangThaiHienThi = 1
    `);

    const voucherRes = await pool.request().query(`
      SELECT
        (SELECT COUNT(*) FROM CHUONGTRINHUUDAI WHERE TrangThai = 'CHO_DUYET') AS pendingCampaigns,
        (SELECT COUNT(*) FROM CHUONGTRINHUUDAI WHERE TrangThai = 'DANG_HOAT_DONG') AS activeCampaigns,
        (SELECT COUNT(*) FROM YEUCAUUUDAI WHERE TrangThai = 'TRANH_CHAP') AS openDisputes,
        (SELECT COUNT(*) FROM YEUCAUUUDAI WHERE TrangThai = 'DA_DUNG') AS usedClaims,
        (SELECT COALESCE(SUM(SoTienGiam), 0) FROM YEUCAUUUDAI WHERE TrangThai = 'DA_DUNG') AS confirmedDiscountVnd
    `);

    const apptRes = await pool.request().query(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN TrangThai = 'CHO_XAC_NHAN' THEN 1 ELSE 0 END) AS pending,
        SUM(CASE WHEN TrangThai = 'DA_HOAN_THANH' THEN 1 ELSE 0 END) AS completed,
        SUM(CASE WHEN YEAR(NgayTao) = YEAR(GETDATE()) AND MONTH(NgayTao) = MONTH(GETDATE()) THEN 1 ELSE 0 END) AS thisMonth
      FROM LICHXEMPHONG
    `);

    const regionRoomsRes = await pool.request().query(`
      SELECT COALESCE(kv.Mien, 'BAC') AS region, COUNT(t.MaTin) AS roomCount
      FROM KHUVUC kv
      LEFT JOIN TINDANG t ON kv.MaKhuVuc = t.MaKhuVuc AND t.TrangThai = 'DA_DUYET' AND t.PhongTrong = 1
      GROUP BY COALESCE(kv.Mien, 'BAC')
    `);

    const areaDistRes = await pool.request().query(`
      SELECT TOP 12 CONCAT(kv.TenKhuVuc, N' (', kv.TinhThanh, N')') AS name, COUNT(t.MaTin) AS value
      FROM KHUVUC kv
      LEFT JOIN TINDANG t ON kv.MaKhuVuc = t.MaKhuVuc AND t.TrangThai = 'DA_DUYET'
      GROUP BY kv.TenKhuVuc, kv.TinhThanh
      HAVING COUNT(t.MaTin) > 0
      ORDER BY value DESC
    `);

    let filteredRangeSummary = null;
    if (fromDate || toDate) {
      const fReq = pool.request();
      let dateCond = 'WHERE 1=1';
      if (fromDate) {
        dateCond += ' AND CAST(NgayTao AS DATE) >= @fromD';
        fReq.input('fromD', sql.Date, fromDate);
      }
      if (toDate) {
        dateCond += ' AND CAST(NgayTao AS DATE) <= @toD';
        fReq.input('toD', sql.Date, toDate);
      }
      const rangeRes = await fReq.query(`
        SELECT
          (SELECT COUNT(*) FROM NGUOIDUNG ${dateCond}) AS newUsers,
          (SELECT COUNT(*) FROM TINDANG ${dateCond}) AS newListings,
          (SELECT COUNT(*) FROM LICHXEMPHONG ${dateCond}) AS newAppointments,
          (SELECT COUNT(*) FROM BAOCAOVIPHAM ${dateCond}) AS newReports
      `);
      filteredRangeSummary = {
        fromDate: fromDate || null,
        toDate: toDate || null,
        ...rangeRes.recordset[0],
      };
    }

    return res.json({
      success: true,
      generatedAt: new Date().toISOString(),
      data: {
        users: usersRes.recordset[0],
        listings: listingsRes.recordset[0],
        pendingLandlordRequests: landlordReqRes.recordset[0].pending || 0,
        reports: reportsStatRes.recordset[0],
        universities: uniStatRes.recordset[0],
        vouchers: voucherRes.recordset[0],
        appointments: apptRes.recordset[0],
        totalAppointments: apptRes.recordset[0].total || 0,
        regionRooms: regionRoomsRes.recordset,
        areaDistribution: areaDistRes.recordset,
        filteredRangeSummary,
      },
    });
  } catch (err) {
    console.error('[Admin Stats Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa tải được thống kê vận hành.' });
  }
});

module.exports = router;

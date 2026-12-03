const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { getPool, sql } = require('../config/db');
const { authenticateToken, requireRoles } = require('../middleware/auth');
const {
  VALID_ELECTRIC_UNITS,
  VALID_WATER_UNITS,
  VALID_SERVICE_UNITS,
  VALID_PARKING_UNITS,
  parseNonNegativeNumber,
} = require('../utils/costCalculator');

const router = express.Router();

router.use(authenticateToken, requireRoles('CHUTRO'));

const uploadsDir = path.join(__dirname, '../../uploads/rooms');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    const safeName = `room_${req.user.userId}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}${ext}`;
    cb(null, safeName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 10 },
  fileFilter: (req, file, cb) => {
    const allowedMime = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedMime.includes(file.mimetype)) {
      return cb(new Error('Chỉ chấp nhận ảnh định dạng JPG, PNG hoặc WEBP (tối đa 5MB mỗi ảnh).'));
    }
    return cb(null, true);
  },
});

function validateListingPayload(body, isSubmittingForReview) {
  const errors = [];
  const tieuDe = String(body.tieuDe || '').trim();
  const diaChiChiTiet = String(body.diaChiChiTiet || '').trim();
  const giaThue = parseNonNegativeNumber(body.giaThue);
  const dienTich = parseNonNegativeNumber(body.dienTich);
  const images = Array.isArray(body.hinhAnhUrls)
    ? body.hinhAnhUrls.map((u) => String(u || '').trim()).filter((u) => u.length > 0)
    : [];

  const donViDien = VALID_ELECTRIC_UNITS.includes(body.donViDien) ? body.donViDien : 'CHUA_RO';
  const donViNuoc = VALID_WATER_UNITS.includes(body.donViNuoc) ? body.donViNuoc : 'CHUA_RO';
  const donViPhiDichVu = VALID_SERVICE_UNITS.includes(body.donViPhiDichVu) ? body.donViPhiDichVu : 'CHUA_RO';
  const donViGuiXe = VALID_PARKING_UNITS.includes(body.donViGuiXe) ? body.donViGuiXe : 'CHUA_RO';

  const giaDien = parseNonNegativeNumber(body.giaDien);
  const giaNuoc = parseNonNegativeNumber(body.giaNuoc);
  const phiDichVu = parseNonNegativeNumber(body.phiDichVu);
  const phiGuiXe = parseNonNegativeNumber(body.phiGuiXe);
  const tienCoc = parseNonNegativeNumber(body.tienCoc);

  if (!giaDien.isValid) errors.push('Đơn giá điện không được là số âm.');
  if (!giaNuoc.isValid) errors.push('Đơn giá nước không được là số âm.');
  if (!phiDichVu.isValid) errors.push('Phí dịch vụ không được là số âm.');
  if (!phiGuiXe.isValid) errors.push('Phí gửi xe không được là số âm.');
  if (!tienCoc.isValid) errors.push('Tiền cọc không được là số âm.');

  if (isSubmittingForReview) {
    if (tieuDe.length < 10) errors.push('Tiêu đề tin đăng cần tối thiểu 10 ký tự.');
    if (diaChiChiTiet.length < 6) errors.push('Vui lòng nhập địa chỉ chi tiết của phòng.');
    if (!giaThue.isValid || giaThue.isMissing || giaThue.value <= 0) errors.push('Giá thuê hàng tháng phải lớn hơn 0.');
    if (!dienTich.isValid || dienTich.isMissing || dienTich.value <= 0) errors.push('Diện tích phòng phải lớn hơn 0.');
    if (images.length < 3 || images.length > 10) {
      errors.push('Khi gửi duyệt, tin đăng bắt buộc có từ 3 đến 10 ảnh thật của phòng.');
    }
  } else {
    // Draft (NHAP) allows missing photos & incomplete fields!
    if (!tieuDe) errors.push('Vui lòng nhập ít nhất tiêu đề ngắn để lưu bản nháp.');
  }

  return {
    errors,
    clean: {
      tieuDe,
      moTa: String(body.moTa || '').trim(),
      maLoaiPhong: parseInt(body.maLoaiPhong, 10) || 1,
      maKhuVuc: parseInt(body.maKhuVuc, 10) || 1,
      diaChiChiTiet: diaChiChiTiet || 'Đang cập nhật địa chỉ',
      viDo: body.viDo !== undefined && body.viDo !== '' ? Number(body.viDo) : null,
      kinhDo: body.kinhDo !== undefined && body.kinhDo !== '' ? Number(body.kinhDo) : null,
      dienTich: dienTich.value || 15,
      giaThue: giaThue.value || 0,
      tienCoc: tienCoc.isMissing ? null : tienCoc.value,
      giaDien: donViDien === 'MIEN_PHI' ? 0 : giaDien.isMissing ? null : giaDien.value,
      giaNuoc: donViNuoc === 'MIEN_PHI' ? 0 : giaNuoc.isMissing ? null : giaNuoc.value,
      phiDichVu: donViPhiDichVu === 'MIEN_PHI' ? 0 : phiDichVu.isMissing ? null : phiDichVu.value,
      phiGuiXe: donViGuiXe === 'MIEN_PHI' ? 0 : phiGuiXe.isMissing ? null : phiGuiXe.value,
      donViDien,
      donViNuoc,
      donViPhiDichVu,
      donViGuiXe,
      chiPhiKhac: String(body.chiPhiKhac || '').trim() || null,
      thongTinPCCC: String(body.thongTinPCCC || '').trim() || null,
      soNguoiToiDa: Math.max(1, parseInt(body.soNguoiToiDa, 10) || 2),
      gioGiacTuDo: body.gioGiacTuDo ? 1 : 0,
      choNuoiThuCung: body.choNuoiThuCung ? 1 : 0,
      chungChu: body.chungChu ? 1 : 0,
      phongTrong: body.phongTrong !== undefined ? (body.phongTrong ? 1 : 0) : 1,
      tienIchIds: Array.isArray(body.tienIchIds) ? body.tienIchIds.map((x) => parseInt(x, 10)).filter((n) => Number.isInteger(n)) : [],
      hinhAnhUrls: images.slice(0, 10),
    },
  };
}

/**
 * 1. POST /api/landlord/upload-images
 */
router.post('/upload-images', (req, res) => {
  upload.array('images', 10)(req, res, (err) => {
    if (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
    const files = req.files || [];
    if (files.length === 0) {
      return res.status(400).json({ success: false, message: 'Vui lòng chọn ít nhất một file ảnh.' });
    }
    const urls = files.map((f) => `/uploads/rooms/${f.filename}`);
    return res.status(201).json({ success: true, urls });
  });
});

/**
 * 2. GET /api/landlord/listings
 * Strictly scoped to req.user.userId (C5 IDOR protection).
 */
router.get('/listings', async (req, res) => {
  try {
    const pool = await getPool();
    const uid = req.user.userId;

    const result = await pool
      .request()
      .input('uid', sql.Int, uid)
      .query(`
        SELECT t.*, lp.TenLoaiPhong, kv.TenKhuVuc,
               (SELECT TOP 1 DuongDan FROM HINHANHTIN WHERE MaTin = t.MaTin ORDER BY LaAnhChinh DESC, ThuTu ASC) AS AnhChinh,
               (SELECT COUNT(*) FROM HINHANHTIN WHERE MaTin = t.MaTin) AS SoAnh
        FROM TINDANG t
        LEFT JOIN LOAIPHONG lp ON t.MaLoaiPhong = lp.MaLoaiPhong
        LEFT JOIN KHUVUC kv ON t.MaKhuVuc = kv.MaKhuVuc
        WHERE t.MaChutro = @uid
        ORDER BY t.NgayTao DESC
      `);

    const roomIds = result.recordset.map((r) => r.MaTin);
    const imagesMap = {};
    const amMap = {};
    if (roomIds.length > 0) {
      const imgRes = await pool.request().query(`SELECT MaTin, DuongDan FROM HINHANHTIN WHERE MaTin IN (${roomIds.join(',')}) ORDER BY LaAnhChinh DESC, ThuTu ASC`);
      imgRes.recordset.forEach((i) => {
        if (!imagesMap[i.MaTin]) imagesMap[i.MaTin] = [];
        imagesMap[i.MaTin].push(i.DuongDan);
      });
      const amRes = await pool.request().query(`SELECT MaTin, MaTienIch FROM TINDANG_TIENICH WHERE MaTin IN (${roomIds.join(',')})`);
      amRes.recordset.forEach((a) => {
        if (!amMap[a.MaTin]) amMap[a.MaTin] = [];
        amMap[a.MaTin].push(a.MaTienIch);
      });
    }

    const listings = result.recordset.map((r) => ({
      ...r,
      thumbnail: r.AnhChinh || null,
      images: imagesMap[r.MaTin] || [],
      tienIchIds: amMap[r.MaTin] || [],
      hasMissingFeeUnits:
        r.DonViDien === 'CHUA_RO' ||
        r.DonViNuoc === 'CHUA_RO' ||
        r.DonViPhiDichVu === 'CHUA_RO' ||
        r.DonViGuiXe === 'CHUA_RO',
    }));

    return res.json({ success: true, data: listings });
  } catch (err) {
    console.error('[Landlord Listings Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa tải được danh sách tin của bạn.' });
  }
});

/**
 * 3. POST /api/landlord/listings
 * Supports saving NHAP (allows missing photos) OR submitting CHO_DUYET (enforces 3-10 real photos).
 * NEVER lets landlord self-approve (DA_DUYET) and NEVER injects fake Unsplash URLs.
 */
router.post('/listings', async (req, res) => {
  try {
    const requestedStatus = req.body.trangThai === 'NHAP' ? 'NHAP' : 'CHO_DUYET';
    const isSubmit = requestedStatus === 'CHO_DUYET';
    const { errors, clean } = validateListingPayload(req.body, isSubmit);

    if (errors.length > 0) {
      return res.status(400).json({ success: false, message: errors[0], errors });
    }

    const pool = await getPool();
    const uid = req.user.userId;

    const ins = await pool
      .request()
      .input('tieuDe', sql.NVarChar, clean.tieuDe)
      .input('moTa', sql.NVarChar, clean.moTa)
      .input('maChutro', sql.Int, uid)
      .input('maLoaiPhong', sql.Int, clean.maLoaiPhong)
      .input('maKhuVuc', sql.Int, clean.maKhuVuc)
      .input('diaChi', sql.NVarChar, clean.diaChiChiTiet)
      .input('viDo', sql.Decimal(10, 8), clean.viDo)
      .input('kinhDo', sql.Decimal(11, 8), clean.kinhDo)
      .input('dienTich', sql.Decimal(6, 2), clean.dienTich)
      .input('giaThue', sql.Decimal(12, 2), clean.giaThue)
      .input('tienCoc', sql.Decimal(12, 2), clean.tienCoc)
      .input('giaDien', sql.Decimal(12, 2), clean.giaDien)
      .input('giaNuoc', sql.Decimal(12, 2), clean.giaNuoc)
      .input('phiDichVu', sql.Decimal(12, 2), clean.phiDichVu)
      .input('phiGuiXe', sql.Decimal(12, 2), clean.phiGuiXe)
      .input('dvDien', sql.VarChar, clean.donViDien)
      .input('dvNuoc', sql.VarChar, clean.donViNuoc)
      .input('dvDichVu', sql.VarChar, clean.donViPhiDichVu)
      .input('dvGuiXe', sql.VarChar, clean.donViGuiXe)
      .input('chiPhiKhac', sql.NVarChar, clean.chiPhiKhac)
      .input('pccc', sql.NVarChar, clean.thongTinPCCC)
      .input('soNguoi', sql.Int, clean.soNguoiToiDa)
      .input('gioTuDo', sql.Bit, clean.gioGiacTuDo)
      .input('thuCung', sql.Bit, clean.choNuoiThuCung)
      .input('chungChu', sql.Bit, clean.chungChu)
      .input('phongTrong', sql.Bit, clean.phongTrong)
      .input('trangThai', sql.VarChar, requestedStatus)
      .query(`
        INSERT INTO TINDANG (
          TieuDe, MoTa, MaChutro, MaLoaiPhong, MaKhuVuc, DiaChiChiTiet, ViDo, KinhDo,
          DienTich, GiaThue, TienCoc, GiaDien, GiaNuoc, PhiDichVu, PhiGuiXe,
          DonViDien, DonViNuoc, DonViPhiDichVu, DonViGuiXe, ChiPhiKhac, ThongTinPCCC,
          SoNguoiToiDa, GioGiacTuDo, ChoNuoiThuCung, ChungChu, PhongTrong, TrangThai
        )
        OUTPUT INSERTED.MaTin
        VALUES (
          @tieuDe, @moTa, @maChutro, @maLoaiPhong, @maKhuVuc, @diaChi, @viDo, @kinhDo,
          @dienTich, @giaThue, @tienCoc, @giaDien, @giaNuoc, @phiDichVu, @phiGuiXe,
          @dvDien, @dvNuoc, @dvDichVu, @dvGuiXe, @chiPhiKhac, @pccc,
          @soNguoi, @gioTuDo, @thuCung, @chungChu, @phongTrong, @trangThai
        )
      `);

    const maTin = ins.recordset[0].MaTin;

    for (const amId of clean.tienIchIds) {
      await pool
        .request()
        .input('maTin', sql.Int, maTin)
        .input('amId', sql.Int, amId)
        .query('INSERT INTO TINDANG_TIENICH (MaTin, MaTienIch) VALUES (@maTin, @amId)');
    }

    for (let i = 0; i < clean.hinhAnhUrls.length; i++) {
      await pool
        .request()
        .input('maTin', sql.Int, maTin)
        .input('url', sql.NVarChar, clean.hinhAnhUrls[i])
        .input('main', sql.Bit, i === 0 ? 1 : 0)
        .input('ord', sql.Int, i + 1)
        .query('INSERT INTO HINHANHTIN (MaTin, DuongDan, LaAnhChinh, ThuTu) VALUES (@maTin, @url, @main, @ord)');
    }

    await pool
      .request()
      .input('maTin', sql.Int, maTin)
      .input('moi', sql.VarChar, requestedStatus)
      .input('uid', sql.Int, uid)
      .query(`
        INSERT INTO LICHSUTRANGTHAI (LoaiDoiTuong, MaDoiTuong, TrangThaiCu, TrangThaiMoi, NguoiThucHien, LyDo)
        VALUES ('TINDANG', @maTin, NULL, @moi, @uid, N'Chủ trọ tạo tin đăng')
      `);

    return res.status(201).json({
      success: true,
      maTin,
      trangThai: requestedStatus,
      message:
        requestedStatus === 'NHAP'
          ? 'Đã lưu bản nháp. Bạn có thể bổ sung ảnh và gửi duyệt sau.'
          : 'Đã gửi tin đăng để quản trị viên kiểm duyệt.',
    });
  } catch (err) {
    console.error('[Create Listing Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa lưu được tin đăng. Dữ liệu trên biểu mẫu vẫn được giữ lại.' });
  }
});

router.put('/listings/:id', async (req, res) => {
  try {
    const maTin = parseInt(req.params.id, 10);
    const uid = req.user.userId;
    const pool = await getPool();

    const curRes = await pool
      .request()
      .input('id', sql.Int, maTin)
      .query('SELECT * FROM TINDANG WHERE MaTin = @id');

    if (curRes.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy tin đăng.' });
    }
    const existing = curRes.recordset[0];
    if (existing.MaChutro !== uid) {
      return res.status(403).json({ success: false, message: 'Bạn không có quyền chỉnh sửa tin đăng này.' });
    }
    if (existing.TrangThai === 'VI_PHAM') {
      return res.status(403).json({ success: false, message: 'Tin đã bị ẩn do vi phạm. Liên hệ quản trị viên để xem xét.' });
    }

    const wantSubmit = req.body.trangThai === 'CHO_DUYET' || existing.TrangThai === 'DA_DUYET';
    const nextStatus = req.body.trangThai === 'NHAP' && existing.TrangThai === 'NHAP' ? 'NHAP' : 'CHO_DUYET';

    // Load current images if client didn't send hinhAnhUrls
    let bodyWithImages = { ...req.body };
    if (!Array.isArray(req.body.hinhAnhUrls)) {
      const curImgs = await pool
        .request()
        .input('id', sql.Int, maTin)
        .query('SELECT DuongDan FROM HINHANHTIN WHERE MaTin = @id ORDER BY LaAnhChinh DESC, ThuTu ASC');
      bodyWithImages.hinhAnhUrls = curImgs.recordset.map((r) => r.DuongDan);
    }

    const { errors, clean } = validateListingPayload(bodyWithImages, wantSubmit);
    if (errors.length > 0) {
      return res.status(400).json({ success: false, message: errors[0], errors });
    }

    await pool
      .request()
      .input('id', sql.Int, maTin)
      .input('tieuDe', sql.NVarChar, clean.tieuDe)
      .input('moTa', sql.NVarChar, clean.moTa)
      .input('maLoaiPhong', sql.Int, clean.maLoaiPhong)
      .input('maKhuVuc', sql.Int, clean.maKhuVuc)
      .input('diaChi', sql.NVarChar, clean.diaChiChiTiet)
      .input('viDo', sql.Decimal(10, 8), clean.viDo ?? existing.ViDo)
      .input('kinhDo', sql.Decimal(11, 8), clean.kinhDo ?? existing.KinhDo)
      .input('dienTich', sql.Decimal(6, 2), clean.dienTich)
      .input('giaThue', sql.Decimal(12, 2), clean.giaThue)
      .input('tienCoc', sql.Decimal(12, 2), clean.tienCoc)
      .input('giaDien', sql.Decimal(12, 2), clean.giaDien)
      .input('giaNuoc', sql.Decimal(12, 2), clean.giaNuoc)
      .input('phiDichVu', sql.Decimal(12, 2), clean.phiDichVu)
      .input('phiGuiXe', sql.Decimal(12, 2), clean.phiGuiXe)
      .input('dvDien', sql.VarChar, clean.donViDien)
      .input('dvNuoc', sql.VarChar, clean.donViNuoc)
      .input('dvDichVu', sql.VarChar, clean.donViPhiDichVu)
      .input('dvGuiXe', sql.VarChar, clean.donViGuiXe)
      .input('chiPhiKhac', sql.NVarChar, clean.chiPhiKhac)
      .input('pccc', sql.NVarChar, clean.thongTinPCCC)
      .input('soNguoi', sql.Int, clean.soNguoiToiDa)
      .input('gioTuDo', sql.Bit, clean.gioGiacTuDo)
      .input('thuCung', sql.Bit, clean.choNuoiThuCung)
      .input('chungChu', sql.Bit, clean.chungChu)
      .input('trangThai', sql.VarChar, nextStatus)
      .query(`
        UPDATE TINDANG
        SET TieuDe = @tieuDe, MoTa = @moTa, MaLoaiPhong = @maLoaiPhong, MaKhuVuc = @maKhuVuc,
            DiaChiChiTiet = @diaChi, ViDo = @viDo, KinhDo = @kinhDo, DienTich = @dienTich,
            GiaThue = @giaThue, TienCoc = @tienCoc, GiaDien = @giaDien, GiaNuoc = @giaNuoc,
            PhiDichVu = @phiDichVu, PhiGuiXe = @phiGuiXe,
            DonViDien = @dvDien, DonViNuoc = @dvNuoc, DonViPhiDichVu = @dvDichVu, DonViGuiXe = @dvGuiXe,
            ChiPhiKhac = @chiPhiKhac, ThongTinPCCC = @pccc, SoNguoiToiDa = @soNguoi,
            GioGiacTuDo = @gioTuDo, ChoNuoiThuCung = @thuCung, ChungChu = @chungChu,
            TrangThai = @trangThai, LyDoTuChoi = NULL, NgayCapNhat = GETDATE()
        WHERE MaTin = @id
      `);

    if (Array.isArray(req.body.tienIchIds)) {
      await pool.request().input('id', sql.Int, maTin).query('DELETE FROM TINDANG_TIENICH WHERE MaTin = @id');
      for (const amId of clean.tienIchIds) {
        await pool.request().input('id', sql.Int, maTin).input('amId', sql.Int, amId).query('INSERT INTO TINDANG_TIENICH (MaTin, MaTienIch) VALUES (@id, @amId)');
      }
    }

    if (Array.isArray(req.body.hinhAnhUrls)) {
      await pool.request().input('id', sql.Int, maTin).query('DELETE FROM HINHANHTIN WHERE MaTin = @id');
      for (let i = 0; i < clean.hinhAnhUrls.length; i++) {
        await pool
          .request()
          .input('id', sql.Int, maTin)
          .input('url', sql.NVarChar, clean.hinhAnhUrls[i])
          .input('main', sql.Bit, i === 0 ? 1 : 0)
          .input('ord', sql.Int, i + 1)
          .query('INSERT INTO HINHANHTIN (MaTin, DuongDan, LaAnhChinh, ThuTu) VALUES (@id, @url, @main, @ord)');
      }
    }

    await pool
      .request()
      .input('id', sql.Int, maTin)
      .input('cu', sql.VarChar, existing.TrangThai)
      .input('moi', sql.VarChar, nextStatus)
      .input('uid', sql.Int, uid)
      .query(`
        INSERT INTO LICHSUTRANGTHAI (LoaiDoiTuong, MaDoiTuong, TrangThaiCu, TrangThaiMoi, NguoiThucHien, LyDo)
        VALUES ('TINDANG', @id, @cu, @moi, @uid, N'Chủ trọ chỉnh sửa nội dung tin đăng')
      `);

    return res.json({
      success: true,
      trangThai: nextStatus,
      message:
        existing.TrangThai === 'DA_DUYET'
          ? 'Đã cập nhật tin đăng và chuyển sang chờ duyệt lại trước khi hiển thị công khai.'
          : nextStatus === 'CHO_DUYET'
          ? 'Đã gửi tin đăng để quản trị viên duyệt.'
          : 'Đã lưu thay đổi bản nháp.',
    });
  } catch (err) {
    console.error('[Edit Listing Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa cập nhật được tin đăng.' });
  }
});

/**
 * 5. PATCH /api/landlord/listings/:id/availability
 * Quick toggle PhongTrong (0 = hết phòng, 1 = còn phòng).
 * When marked out of stock (0), notifies tenants who have active appointments WITHOUT marking them viewed!
 */
router.patch('/listings/:id/availability', async (req, res) => {
  try {
    const maTin = parseInt(req.params.id, 10);
    const phongTrong = req.body.phongTrong ? 1 : 0;
    const uid = req.user.userId;

    const pool = await getPool();
    const check = await pool
      .request()
      .input('id', sql.Int, maTin)
      .query('SELECT MaTin, MaChutro, TieuDe, PhongTrong FROM TINDANG WHERE MaTin = @id');

    if (check.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy tin đăng.' });
    }
    if (check.recordset[0].MaChutro !== uid) {
      return res.status(403).json({ success: false, message: 'Bạn không có quyền thay đổi tình trạng phòng này.' });
    }

    await pool
      .request()
      .input('id', sql.Int, maTin)
      .input('pt', sql.Bit, phongTrong)
      .query('UPDATE TINDANG SET PhongTrong = @pt, NgayCapNhat = GETDATE() WHERE MaTin = @id');

    let notifiedCount = 0;
    if (phongTrong === 0) {
      const openAppts = await pool
        .request()
        .input('id', sql.Int, maTin)
        .query(`
          SELECT MaLich, MaNguoiThue
          FROM LICHXEMPHONG
          WHERE MaTin = @id AND TrangThai IN ('CHO_XAC_NHAN', 'DA_XAC_NHAN', 'DE_XUAT_GIO_KHAC')
        `);

      for (const a of openAppts.recordset) {
        await pool
          .request()
          .input('uid', sql.Int, a.MaNguoiThue)
          .input('tieuDe', sql.NVarChar, 'Phòng bạn hẹn xem đã báo hết phòng')
          .input(
            'noiDung',
            sql.NVarChar,
            `Chủ trọ vừa đánh dấu hết phòng cho "${check.recordset[0].TieuDe}". Bạn có thể vào mục Lịch xem phòng để hủy lịch hoặc tìm phòng khác.`
          )
          .query(`
            INSERT INTO THONGBAO (MaNguoiDung, LoaiThongBao, TieuDe, NoiDung, DuongDan)
            VALUES (@uid, 'LICH_HEN', @tieuDe, @noiDung, '/profile')
          `);
        notifiedCount++;
      }
    }

    return res.json({
      success: true,
      phongTrong: Boolean(phongTrong),
      notifiedAppointments: notifiedCount,
      message:
        phongTrong === 0
          ? `Đã đánh dấu hết phòng. Tin sẽ ngừng xuất hiện trên tìm kiếm, bản đồ, ưu đãi và đặt lịch mới${notifiedCount > 0 ? ` (đã thông báo cho ${notifiedCount} người có lịch hẹn)` : ''}.`
          : 'Đã mở lại trạng thái còn phòng.',
    });
  } catch (err) {
    console.error('[Toggle Availability Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa cập nhật được tình trạng phòng trống.' });
  }
});

/**
 * 6. PUT /api/landlord/listings/:id/status
 * Landlord can ONLY toggle TAM_AN or resubmit CHO_DUYET (NEVER self-approve DA_DUYET!).
 */
router.put('/listings/:id/status', async (req, res) => {
  try {
    const maTin = parseInt(req.params.id, 10);
    const { status } = req.body;
    const uid = req.user.userId;

    if (!['TAM_AN', 'CHO_DUYET'].includes(status)) {
      return res.status(403).json({
        success: false,
        message: 'Chủ trọ không thể tự duyệt tin. Bạn chỉ có thể Tạm ẩn hoặc Gửi duyệt lại.',
      });
    }

    const pool = await getPool();
    const check = await pool
      .request()
      .input('id', sql.Int, maTin)
      .query('SELECT MaTin, MaChutro, TrangThai FROM TINDANG WHERE MaTin = @id');

    if (check.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy tin đăng.' });
    }
    if (check.recordset[0].MaChutro !== uid) {
      return res.status(403).json({ success: false, message: 'Bạn không có quyền thao tác trên tin đăng này.' });
    }
    if (check.recordset[0].TrangThai === 'VI_PHAM') {
      return res.status(403).json({ success: false, message: 'Tin bị ẩn do vi phạm không thể tự gửi duyệt lại.' });
    }

    if (status === 'CHO_DUYET') {
      const imgCountRes = await pool
        .request()
        .input('id', sql.Int, maTin)
        .query('SELECT COUNT(*) AS cnt FROM HINHANHTIN WHERE MaTin = @id');
      const cnt = imgCountRes.recordset[0].cnt;
      if (cnt < 3 || cnt > 10) {
        return res.status(400).json({
          success: false,
          message: 'Tin cần có từ 3 đến 10 ảnh thật trước khi gửi duyệt.',
        });
      }
    }

    await pool
      .request()
      .input('id', sql.Int, maTin)
      .input('st', sql.VarChar, status)
      .query('UPDATE TINDANG SET TrangThai = @st, NgayCapNhat = GETDATE() WHERE MaTin = @id');

    await pool
      .request()
      .input('id', sql.Int, maTin)
      .input('cu', sql.VarChar, check.recordset[0].TrangThai)
      .input('moi', sql.VarChar, status)
      .input('uid', sql.Int, uid)
      .query(`
        INSERT INTO LICHSUTRANGTHAI (LoaiDoiTuong, MaDoiTuong, TrangThaiCu, TrangThaiMoi, NguoiThucHien, LyDo)
        VALUES ('TINDANG', @id, @cu, @moi, @uid, N'Chủ trọ thay đổi trạng thái hiển thị')
      `);

    return res.json({
      success: true,
      trangThai: status,
      message: status === 'TAM_AN' ? 'Đã tạm ẩn tin đăng.' : 'Đã gửi tin đăng để quản trị viên duyệt lại.',
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa cập nhật được trạng thái tin.' });
  }
});

/**
 * 7. GET /api/landlord/appointments
 */
router.get('/appointments', async (req, res) => {
  try {
    const pool = await getPool();
    const uid = req.user.userId;

    const result = await pool
      .request()
      .input('uid', sql.Int, uid)
      .query(`
        SELECT l.*, t.TieuDe AS TenPhong, t.DiaChiChiTiet, t.PhongTrong,
               u.HoTen AS TenNguoiThue, u.Email AS EmailNguoiThue, u.SoDienThoai AS SdtNguoiThue
        FROM LICHXEMPHONG l
        JOIN TINDANG t ON l.MaTin = t.MaTin
        JOIN NGUOIDUNG u ON l.MaNguoiThue = u.MaNguoiDung
        WHERE l.MaChutro = @uid
        ORDER BY
          CASE WHEN l.TrangThai = 'CHO_XAC_NHAN' THEN 0 ELSE 1 END,
          l.NgayXem ASC, l.GioXem ASC
      `);

    return res.json({ success: true, appointments: result.recordset });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa tải được danh sách lịch hẹn.' });
  }
});

/**
 * 8. GET /api/landlord/statistics
 */
router.get('/statistics', async (req, res) => {
  try {
    const pool = await getPool();
    const uid = req.user.userId;

    const statsRes = await pool
      .request()
      .input('uid', sql.Int, uid)
      .query(`
        SELECT
          COUNT(*) AS totalListings,
          SUM(CASE WHEN TrangThai = 'DA_DUYET' AND PhongTrong = 1 THEN 1 ELSE 0 END) AS vacantListings,
          SUM(CASE WHEN TrangThai = 'DA_DUYET' THEN 1 ELSE 0 END) AS activeListings,
          SUM(CASE WHEN TrangThai = 'CHO_DUYET' THEN 1 ELSE 0 END) AS pendingListings,
          SUM(COALESCE(LuotXem, 0)) AS totalViews,
          SUM(COALESCE(LuotLuu, 0)) AS totalSaves
        FROM TINDANG
        WHERE MaChutro = @uid
      `);

    const apptRes = await pool
      .request()
      .input('uid', sql.Int, uid)
      .query(`
        SELECT
          COUNT(*) AS totalAppointments,
          SUM(CASE WHEN TrangThai = 'CHO_XAC_NHAN' THEN 1 ELSE 0 END) AS pendingAppointments
        FROM LICHXEMPHONG
        WHERE MaChutro = @uid
      `);

    const voucherRes = await pool
      .request()
      .input('uid', sql.Int, uid)
      .query(`
        SELECT
          SUM(CASE WHEN TrangThai IN ('DANG_GIU', 'CHO_DOI_SOAT') THEN 1 ELSE 0 END) AS pendingVoucherClaims,
          SUM(CASE WHEN TrangThai = 'DA_DUNG' THEN 1 ELSE 0 END) AS usedVoucherClaims,
          SUM(CASE WHEN TrangThai = 'DA_DUNG' THEN SoTienGiam ELSE 0 END) AS confirmedDiscountTotal
        FROM YEUCAUUUDAI
        WHERE MaChutro = @uid
      `);

    const s = statsRes.recordset[0];
    const a = apptRes.recordset[0];
    const v = voucherRes.recordset[0];

    return res.json({
      success: true,
      statistics: {
        totalListings: s.totalListings || 0,
        vacantListings: s.vacantListings || 0,
        activeListings: s.activeListings || 0,
        pendingListings: s.pendingListings || 0,
        totalViews: s.totalViews || 0,
        totalSaves: s.totalSaves || 0,
        totalAppointments: a.totalAppointments || 0,
        pendingAppointments: a.pendingAppointments || 0,
        pendingVoucherClaims: v.pendingVoucherClaims || 0,
        usedVoucherClaims: v.usedVoucherClaims || 0,
        confirmedDiscountTotal: v.confirmedDiscountTotal || 0,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa tải được số liệu tổng quan.' });
  }
});

module.exports = router;

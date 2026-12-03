const express = require('express');
const { getPool, sql } = require('../config/db');
const { authenticateToken, requireRoles } = require('../middleware/auth');
const { calculateVoucherDiscount } = require('../utils/costCalculator');
const { isListingPubliclyAvailable } = require('../utils/listingVisibility');
const {
  appendVoucherAudit,
  expireOverdueVoucherHolds,
  getActiveVouchersByRoomIds,
  claimVoucher,
} = require('../services/voucherService');

const router = express.Router();

/**
 * 1. GET /api/vouchers/room/:roomId
 * Public endpoint returning active approved first-month voucher(s) for a room.
 */
router.get('/room/:roomId', async (req, res) => {
  try {
    const roomId = parseInt(req.params.roomId, 10);
    if (!Number.isInteger(roomId) || roomId <= 0) {
      return res.status(400).json({ success: false, message: 'Mã tin không hợp lệ.' });
    }

    const pool = await getPool();
    const roomRes = await pool
      .request()
      .input('id', sql.Int, roomId)
      .query('SELECT MaTin, GiaThue, TrangThai, PhongTrong, NgayHetHan FROM TINDANG WHERE MaTin = @id');

    if (roomRes.recordset.length === 0 || !isListingPubliclyAvailable(roomRes.recordset[0])) {
      return res.json({ success: true, vouchers: [], bestVoucher: null });
    }

    const room = roomRes.recordset[0];
    const map = await getActiveVouchersByRoomIds(pool, { [room.MaTin]: room });
    const list = map[room.MaTin] || [];

    return res.json({
      success: true,
      vouchers: list,
      bestVoucher: list[0] || null,
    });
  } catch (err) {
    console.error('[Vouchers By Room Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa tải được ưu đãi cho phòng này.' });
  }
});

/**
 * 2. POST /api/vouchers/claim
 * Tenant explicitly reserves a first-month rent discount hold (idempotent + atomic).
 */
router.post('/claim', authenticateToken, async (req, res) => {
  try {
    const { maTin, maUuDai, maCode, idempotencyKey } = req.body;
    const headerKey = req.headers['idempotency-key'] || req.headers['x-idempotency-key'];

    if (!maTin) {
      return res.status(400).json({ success: false, message: 'Thiếu mã phòng muốn áp dụng ưu đãi.' });
    }

    const result = await claimVoucher({
      userId: req.user.userId,
      userRole: req.user.VaiTro,
      maTin,
      maUuDai,
      maCode,
      idempotencyKey: idempotencyKey || headerKey || null,
    });

    return res.status(result.idempotentReplay ? 200 : 201).json({
      success: true,
      idempotentReplay: result.idempotentReplay,
      claim: result.claim,
      message: result.idempotentReplay
        ? `Yêu cầu giữ ưu đãi đã tồn tại (Mã tham chiếu: ${result.claim.MaThamChieu}).`
        : `Đã giữ suất ưu đãi tháng đầu! Mã tham chiếu: ${result.claim.MaThamChieu}. Trạng thái: Chờ xác nhận thuê.`,
    });
  } catch (err) {
    return res.status(err.status || 500).json({
      success: false,
      code: err.code || 'CLAIM_FAILED',
      message: err.status ? err.message : 'Chưa giữ được ưu đãi lúc này. Vui lòng thử lại.',
    });
  }
});

/**
 * 3. GET /api/vouchers/my
 * Tenant views their own voucher holds, reconciliation receipts, and disputes.
 */
router.get('/my', authenticateToken, async (req, res) => {
  try {
    await expireOverdueVoucherHolds();
    const pool = await getPool();
    const uid = req.user.userId;

    const result = await pool
      .request()
      .input('uid', sql.Int, uid)
      .query(`
        SELECT y.*, c.MaCode, c.TenUuDai, c.LoaiGiam, c.GiaTriGiam, c.GiamToiDa,
               t.TieuDe AS TenPhong, t.DiaChiChiTiet, t.GiaThue AS GiaThueHienTai, t.PhongTrong,
               uChu.HoTen AS TenChuTro, uChu.SoDienThoai AS SdtChuTro
        FROM YEUCAUUUDAI y
        JOIN CHUONGTRINHUUDAI c ON y.MaUuDai = c.MaUuDai
        JOIN TINDANG t ON y.MaTin = t.MaTin
        JOIN NGUOIDUNG uChu ON y.MaChutro = uChu.MaNguoiDung
        WHERE y.MaNguoiThue = @uid
        ORDER BY y.NgayTao DESC
      `);

    return res.json({ success: true, claims: result.recordset });
  } catch (err) {
    console.error('[My Vouchers Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa tải được danh sách mã ưu đãi của bạn.' });
  }
});

/**
 * 4. GET /api/vouchers/claims/:id
 * Strictly accessible ONLY by the claim's tenant, landlord, or admin (IDOR protected).
 */
router.get('/claims/:id', authenticateToken, async (req, res) => {
  try {
    const claimId = parseInt(req.params.id, 10);
    if (!Number.isInteger(claimId) || claimId <= 0) {
      return res.status(400).json({ success: false, message: 'Mã yêu cầu không hợp lệ.' });
    }

    const pool = await getPool();
    const resClaim = await pool
      .request()
      .input('id', sql.Int, claimId)
      .query(`
        SELECT y.*, c.MaCode, c.TenUuDai, t.TieuDe AS TenPhong, t.DiaChiChiTiet,
               uChu.HoTen AS TenChuTro, uThue.HoTen AS TenNguoiThue, uThue.SoDienThoai AS SdtNguoiThue
        FROM YEUCAUUUDAI y
        JOIN CHUONGTRINHUUDAI c ON y.MaUuDai = c.MaUuDai
        JOIN TINDANG t ON y.MaTin = t.MaTin
        JOIN NGUOIDUNG uChu ON y.MaChutro = uChu.MaNguoiDung
        JOIN NGUOIDUNG uThue ON y.MaNguoiThue = uThue.MaNguoiDung
        WHERE y.MaYeuCau = @id
      `);

    if (resClaim.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy yêu cầu ưu đãi.' });
    }

    const claim = resClaim.recordset[0];
    const uid = req.user.userId;
    if (
      req.user.VaiTro !== 'QUANTRIVIEN' &&
      claim.MaNguoiThue !== uid &&
      claim.MaChutro !== uid
    ) {
      return res.status(403).json({ success: false, message: 'Bạn không có quyền xem phiếu đối chiếu này.' });
    }

    const auditRes = await pool
      .request()
      .input('id', sql.Int, claimId)
      .query(`
        SELECT l.*, u.HoTen AS TenNguoiThucHien
        FROM LICHSUUUDAI l
        LEFT JOIN NGUOIDUNG u ON l.NguoiThucHien = u.MaNguoiDung
        WHERE l.LoaiDoiTuong = 'YEU_CAU' AND l.MaDoiTuong = @id
        ORDER BY l.NgayTao ASC
      `);

    return res.json({
      success: true,
      claim,
      history: auditRes.recordset,
      receiptNote:
        'Biên nhận đối chiếu mức giảm tiền thuê tháng đầu giữa chủ trọ và người thuê. Không phải chứng từ chuyển tiền trực tuyến.',
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa tải được chi tiết phiếu ưu đãi.' });
  }
});

/**
 * 5. POST /api/vouchers/claims/:id/cancel
 * Tenant cancels unconfirmed DANG_GIU hold and atomically returns 1 slot.
 */
router.post('/claims/:id/cancel', authenticateToken, async (req, res) => {
  const claimId = parseInt(req.params.id, 10);
  if (!Number.isInteger(claimId) || claimId <= 0) {
    return res.status(400).json({ success: false, message: 'Mã yêu cầu không hợp lệ.' });
  }

  const pool = await getPool();
  const tx = new sql.Transaction(pool);

  try {
    await tx.begin(sql.ISOLATION_LEVEL.READ_COMMITTED);

    const claimRes = await new sql.Request(tx)
      .input('id', sql.Int, claimId)
      .query('SELECT * FROM YEUCAUUUDAI WITH (UPDLOCK, HOLDLOCK) WHERE MaYeuCau = @id');

    if (claimRes.recordset.length === 0) {
      await tx.rollback();
      return res.status(404).json({ success: false, message: 'Không tìm thấy yêu cầu ưu đãi.' });
    }

    const claim = claimRes.recordset[0];
    if (claim.MaNguoiThue !== req.user.userId) {
      await tx.rollback();
      return res.status(403).json({ success: false, message: 'Bạn không có quyền hủy mã ưu đãi của người khác.' });
    }

    if (claim.TrangThai !== 'DANG_GIU' || claim.ChuTroXacNhanLuc || claim.NguoiThueXacNhanLuc) {
      await tx.rollback();
      return res.status(409).json({
        success: false,
        message: 'Chỉ có thể hủy lượt giữ khi chưa có bên nào xác nhận thuê.',
      });
    }

    const reason = String(req.body.lyDo || '').trim() || 'Người thuê chủ động hủy giữ suất trước khi ký';
    const upd = await new sql.Request(tx)
      .input('id', sql.Int, claimId)
      .input('reason', sql.NVarChar, reason)
      .query(`
        UPDATE YEUCAUUUDAI
        SET TrangThai = 'DA_HUY', LyDoHuy = @reason, DaHoanSuat = 1, NgayCapNhat = SYSUTCDATETIME()
        WHERE MaYeuCau = @id AND TrangThai = 'DANG_GIU' AND DaHoanSuat = 0
      `);

    if (upd.rowsAffected[0] === 1) {
      await new sql.Request(tx)
        .input('cid', sql.Int, claim.MaUuDai)
        .query(`
          UPDATE CHUONGTRINHUUDAI
          SET SoSuatDaGiu = CASE WHEN SoSuatDaGiu > 0 THEN SoSuatDaGiu - 1 ELSE 0 END,
              NgayCapNhat = SYSUTCDATETIME()
          WHERE MaUuDai = @cid
        `);

      await appendVoucherAudit(tx, {
        loaiDoiTuong: 'YEU_CAU',
        maDoiTuong: claimId,
        trangThaiCu: 'DANG_GIU',
        trangThaiMoi: 'DA_HUY',
        nguoiThucHien: req.user.userId,
        lyDo: reason,
      });
    }

    await tx.commit();
    return res.json({ success: true, message: 'Đã hủy giữ suất ưu đãi và hoàn lại 1 suất cho chương trình.' });
  } catch (err) {
    try {
      await tx.rollback();
    } catch {
      // ignore
    }
    return res.status(500).json({ success: false, message: 'Chưa hủy được yêu cầu ưu đãi.' });
  }
});

/**
 * 6. POST /api/vouchers/claims/:id/confirm
 * Dual confirmation by landlord AND tenant matching frozen amount & PhienBanSoTien.
 * Admin is FORBIDDEN from impersonating either side.
 */
router.post('/claims/:id/confirm', authenticateToken, async (req, res) => {
  if (req.user.VaiTro === 'QUANTRIVIEN') {
    return res.status(403).json({
      success: false,
      message: 'Quản trị viên không thể xác nhận thay người thuê hoặc chủ trọ.',
    });
  }

  const claimId = parseInt(req.params.id, 10);
  if (!Number.isInteger(claimId) || claimId <= 0) {
    return res.status(400).json({ success: false, message: 'Mã yêu cầu không hợp lệ.' });
  }

  const pool = await getPool();
  const tx = new sql.Transaction(pool);

  try {
    await tx.begin(sql.ISOLATION_LEVEL.READ_COMMITTED);

    const claimRes = await new sql.Request(tx)
      .input('id', sql.Int, claimId)
      .query('SELECT * FROM YEUCAUUUDAI WITH (UPDLOCK, HOLDLOCK) WHERE MaYeuCau = @id');

    if (claimRes.recordset.length === 0) {
      await tx.rollback();
      return res.status(404).json({ success: false, message: 'Không tìm thấy yêu cầu ưu đãi.' });
    }

    const claim = claimRes.recordset[0];
    const uid = req.user.userId;
    const isLandlord = claim.MaChutro === uid;
    const isTenant = claim.MaNguoiThue === uid;

    if (!isLandlord && !isTenant) {
      await tx.rollback();
      return res.status(403).json({
        success: false,
        message: 'Bạn không có quyền xác nhận yêu cầu ưu đãi này.',
      });
    }

    if (claim.TrangThai === 'DA_DUNG') {
      await tx.commit();
      return res.json({ success: true, claim, message: 'Ưu đãi này đã hoàn tất đối chiếu hai bên trước đó.' });
    }

    if (!['DANG_GIU', 'CHO_DOI_SOAT'].includes(claim.TrangThai)) {
      await tx.rollback();
      return res.status(409).json({
        success: false,
        message: `Không thể xác nhận yêu cầu đang ở trạng thái ${claim.TrangThai}.`,
      });
    }

    const now = new Date();
    // If unconfirmed and past hold expiry -> expire cleanly
    if (
      claim.TrangThai === 'DANG_GIU' &&
      !claim.ChuTroXacNhanLuc &&
      !claim.NguoiThueXacNhanLuc &&
      new Date(claim.HetHanGiuLuc) <= now
    ) {
      await expireOverdueVoucherHolds(tx, claim.MaUuDai, now);
      await tx.commit();
      return res.status(409).json({
        success: false,
        code: 'HOLD_EXPIRED',
        message: 'Mã giữ suất đã hết thời hạn 24 giờ và tự động hoàn suất. Nếu còn suất, người thuê có thể bấm Dùng ưu đãi lại.',
      });
    }

    // Validate amount version match
    const clientVersion = req.body.phienBanSoTien !== undefined ? parseInt(req.body.phienBanSoTien, 10) : claim.PhienBanSoTien;
    if (clientVersion !== claim.PhienBanSoTien) {
      await tx.rollback();
      return res.status(409).json({
        success: false,
        code: 'VERSION_MISMATCH',
        message: 'Phiên bản số tiền đã thay đổi. Vui lòng tải lại phiếu đối chiếu trước khi xác nhận.',
      });
    }

    const confirmedAmount =
      req.body.soTienGiamXacNhan !== undefined && req.body.soTienGiamXacNhan !== null && req.body.soTienGiamXacNhan !== ''
        ? Math.round(Number(req.body.soTienGiamXacNhan))
        : claim.SoTienGiam;

    if (!Number.isFinite(confirmedAmount) || confirmedAmount < 0) {
      await tx.rollback();
      return res.status(400).json({ success: false, message: 'Số tiền giảm xác nhận không hợp lệ.' });
    }

    if (confirmedAmount !== claim.SoTienGiam) {
      await tx.rollback();
      return res.status(409).json({
        success: false,
        code: 'AMOUNT_MISMATCH',
        message: `Số tiền xác nhận (${confirmedAmount.toLocaleString('vi-VN')} đ) không khớp cam kết (${claim.SoTienGiam.toLocaleString('vi-VN')} đ). Nếu thực tế bị áp dụng sai, hãy bấm "Số tiền chưa đúng" để gửi tranh chấp cho quản trị viên.`,
      });
    }

    const prevStatus = claim.TrangThai;
    const landlordConfirmedAt = isLandlord ? now : claim.ChuTroXacNhanLuc;
    const landlordConfirmedAmt = isLandlord ? confirmedAmount : claim.ChuTroSoTienGiamXacNhan;
    const tenantConfirmedAt = isTenant ? now : claim.NguoiThueXacNhanLuc;
    const tenantConfirmedAmt = isTenant ? confirmedAmount : claim.NguoiThueSoTienGiamXacNhan;

    const bothConfirmedAndMatched =
      Boolean(landlordConfirmedAt) &&
      Boolean(tenantConfirmedAt) &&
      landlordConfirmedAmt === claim.SoTienGiam &&
      tenantConfirmedAmt === claim.SoTienGiam;

    const nextStatus = bothConfirmedAndMatched ? 'DA_DUNG' : 'CHO_DOI_SOAT';
    const reconcileDeadline = claim.HanDoiSoatLuc || new Date(now.getTime() + 72 * 60 * 60 * 1000);

    const updatedRes = await new sql.Request(tx)
      .input('id', sql.Int, claimId)
      .input('status', sql.VarChar, nextStatus)
      .input('reconcileDeadline', sql.DateTime2, reconcileDeadline)
      .input('lAt', sql.DateTime2, landlordConfirmedAt ? new Date(landlordConfirmedAt) : null)
      .input('lAmt', sql.Int, landlordConfirmedAmt ?? null)
      .input('tAt', sql.DateTime2, tenantConfirmedAt ? new Date(tenantConfirmedAt) : null)
      .input('tAmt', sql.Int, tenantConfirmedAmt ?? null)
      .query(`
        UPDATE YEUCAUUUDAI
        SET TrangThai = @status,
            HanDoiSoatLuc = @reconcileDeadline,
            ChuTroXacNhanLuc = @lAt,
            ChuTroSoTienGiamXacNhan = @lAmt,
            NguoiThueXacNhanLuc = @tAt,
            NguoiThueSoTienGiamXacNhan = @tAmt,
            NgayCapNhat = SYSUTCDATETIME()
        OUTPUT INSERTED.*
        WHERE MaYeuCau = @id
      `);

    if (bothConfirmedAndMatched && prevStatus !== 'DA_DUNG') {
      await new sql.Request(tx)
        .input('cid', sql.Int, claim.MaUuDai)
        .query(`
          UPDATE CHUONGTRINHUUDAI
          SET SoSuatDaDung = SoSuatDaDung + 1, NgayCapNhat = SYSUTCDATETIME()
          WHERE MaUuDai = @cid AND SoSuatDaDung < TongSoSuat
        `);
    }

    await appendVoucherAudit(tx, {
      loaiDoiTuong: 'YEU_CAU',
      maDoiTuong: claimId,
      trangThaiCu: prevStatus,
      trangThaiMoi: nextStatus,
      nguoiThucHien: uid,
      lyDo: isLandlord
        ? `Chủ trọ xác nhận đã giảm ${confirmedAmount.toLocaleString('vi-VN')} đ tiền thuê tháng đầu.`
        : `Người thuê xác nhận đã được giảm ${confirmedAmount.toLocaleString('vi-VN')} đ tiền thuê tháng đầu.`,
      chiTiet: { confirmedAmount, phienBanSoTien: claim.PhienBanSoTien },
    });

    // Notify counterpart
    const counterpartId = isLandlord ? claim.MaNguoiThue : claim.MaChutro;
    await new sql.Request(tx)
      .input('uid', sql.Int, counterpartId)
      .input('tieuDe', sql.NVarChar, bothConfirmedAndMatched ? `Ưu đãi ${claim.MaThamChieu} đã hoàn tất` : `Cần bạn xác nhận ưu đãi ${claim.MaThamChieu}`)
      .input(
        'noiDung',
        sql.NVarChar,
        bothConfirmedAndMatched
          ? `Hai bên đã khớp mức giảm ${claim.SoTienGiam.toLocaleString('vi-VN')} đ cho mã ${claim.MaThamChieu}. Biên nhận đối chiếu đã được lưu.`
          : `${isLandlord ? 'Chủ trọ' : 'Người thuê'} đã xác nhận mức giảm ${claim.SoTienGiam.toLocaleString('vi-VN')} đ cho mã ${claim.MaThamChieu}. Vui lòng kiểm tra và xác nhận hoặc báo chênh lệch.`
      )
      .input('link', sql.NVarChar, isLandlord ? '/profile' : '/landlord')
      .query(`
        INSERT INTO THONGBAO (MaNguoiDung, LoaiThongBao, TieuDe, NoiDung, DuongDan)
        VALUES (@uid, 'UU_DAI', @tieuDe, @noiDung, @link)
      `);

    await tx.commit();

    return res.json({
      success: true,
      claim: updatedRes.recordset[0],
      message: bothConfirmedAndMatched
        ? 'Hai bên đã xác nhận khớp số tiền. Ưu đãi tháng đầu đã chuyển sang Đã dùng và xuất biên nhận đối chiếu.'
        : 'Đã ghi nhận xác nhận của bạn. Đang chờ bên còn lại đối chiếu và xác nhận.',
    });
  } catch (err) {
    try {
      await tx.rollback();
    } catch {
      // ignore
    }
    console.error('[Confirm Voucher Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa xác nhận được ưu đãi. Vui lòng thử lại.' });
  }
});

/**
 * 7. POST /api/vouchers/claims/:id/dispute
 * Report "Số tiền chưa đúng" -> opens TRANH_CHAP for admin (never releases slot automatically).
 */
router.post('/claims/:id/dispute', authenticateToken, async (req, res) => {
  try {
    const claimId = parseInt(req.params.id, 10);
    const lyDo = String(req.body.lyDo || '').trim();
    if (!Number.isInteger(claimId) || claimId <= 0) {
      return res.status(400).json({ success: false, message: 'Mã yêu cầu không hợp lệ.' });
    }
    if (lyDo.length < 5) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng mô tả rõ chênh lệch số tiền (tối thiểu 5 ký tự) để quản trị viên đối soát.',
      });
    }

    const pool = await getPool();
    const resClaim = await pool
      .request()
      .input('id', sql.Int, claimId)
      .query('SELECT * FROM YEUCAUUUDAI WHERE MaYeuCau = @id');

    if (resClaim.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy yêu cầu ưu đãi.' });
    }

    const claim = resClaim.recordset[0];
    const uid = req.user.userId;
    if (claim.MaNguoiThue !== uid && claim.MaChutro !== uid) {
      return res.status(403).json({ success: false, message: 'Bạn không có quyền gửi tranh chấp cho yêu cầu này.' });
    }

    if (!['DANG_GIU', 'CHO_DOI_SOAT'].includes(claim.TrangThai)) {
      return res.status(409).json({
        success: false,
        message: 'Chỉ có thể báo chênh lệch khi ưu đãi đang giữ chỗ hoặc chờ đối soát.',
      });
    }

    await pool
      .request()
      .input('id', sql.Int, claimId)
      .input('lyDo', sql.NVarChar, lyDo)
      .input('uid', sql.Int, uid)
      .query(`
        UPDATE YEUCAUUUDAI
        SET TrangThai = 'TRANH_CHAP', LyDoTranhChap = @lyDo, NguoiMoTranhChap = @uid, NgayCapNhat = SYSUTCDATETIME()
        WHERE MaYeuCau = @id
      `);

    await appendVoucherAudit(pool, {
      loaiDoiTuong: 'YEU_CAU',
      maDoiTuong: claimId,
      trangThaiCu: claim.TrangThai,
      trangThaiMoi: 'TRANH_CHAP',
      nguoiThucHien: uid,
      lyDo,
    });

    return res.json({
      success: true,
      message: 'Đã ghi nhận phản ánh chênh lệch và chuyển sang quản trị viên xử lý tranh chấp.',
    });
  } catch (err) {
    console.error('[Dispute Voucher Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa gửi được phản ánh chênh lệch.' });
  }
});

/**
 * 8. POST /api/vouchers/campaigns
 * Landlord creates campaign for own rooms (auto opted-in, status CHO_DUYET).
 * Admin creates campaign targeting rooms (landlords MUST opt in per room!).
 */
router.post('/campaigns', authenticateToken, requireRoles('CHUTRO', 'QUANTRIVIEN'), async (req, res) => {
  try {
    const isAdmin = req.user.VaiTro === 'QUANTRIVIEN';
    const uid = req.user.userId;

    const maCode = String(req.body.maCode || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '');
    const tenUuDai = String(req.body.tenUuDai || '').trim();
    const moTaDieuKien = String(req.body.moTaDieuKien || '').trim();
    const loaiGiam = req.body.loaiGiam;
    const giaTriGiam = Math.round(Number(req.body.giaTriGiam));
    const giamToiDa =
      req.body.giamToiDa !== undefined && req.body.giamToiDa !== null && req.body.giamToiDa !== ''
        ? Math.round(Number(req.body.giamToiDa))
        : null;
    const tongSoSuat = parseInt(req.body.tongSoSuat, 10);
    const thoiGianGiuGio = parseInt(req.body.thoiGianGiuGio, 10) || 24;
    const kyApDung = String(req.body.kyApDung || 'Tháng thuê đầy đủ đầu tiên').trim();
    const batDauLuc = new Date(req.body.batDauLuc);
    const ketThucLuc = new Date(req.body.ketThucLuc);
    const roomIds = Array.isArray(req.body.roomIds)
      ? req.body.roomIds.map((id) => parseInt(id, 10)).filter((n) => Number.isInteger(n) && n > 0)
      : [];

    if (!maCode || maCode.length < 3 || !tenUuDai) {
      return res.status(400).json({ success: false, message: 'Vui lòng nhập mã ưu đãi (tối thiểu 3 ký tự) và tên chương trình.' });
    }
    if (!['SO_TIEN', 'PHAN_TRAM'].includes(loaiGiam)) {
      return res.status(400).json({ success: false, message: 'Loại giảm giá phải là SO_TIEN hoặc PHAN_TRAM.' });
    }
    if (!Number.isFinite(giaTriGiam) || giaTriGiam <= 0) {
      return res.status(400).json({ success: false, message: 'Giá trị giảm phải lớn hơn 0.' });
    }
    if (loaiGiam === 'PHAN_TRAM' && (giaTriGiam <= 0 || giaTriGiam > 100)) {
      return res.status(400).json({ success: false, message: 'Tỷ lệ giảm phần trăm phải nằm trong khoảng 1 đến 100%.' });
    }
    if (giamToiDa !== null && (!Number.isFinite(giamToiDa) || giamToiDa <= 0)) {
      return res.status(400).json({ success: false, message: 'Mức giảm tối đa phải lớn hơn 0.' });
    }
    if (!Number.isInteger(tongSoSuat) || tongSoSuat <= 0) {
      return res.status(400).json({ success: false, message: 'Tổng số suất phải lớn hơn 0.' });
    }
    if (Number.isNaN(batDauLuc.getTime()) || Number.isNaN(ketThucLuc.getTime()) || ketThucLuc <= batDauLuc) {
      return res.status(400).json({ success: false, message: 'Thời gian kết thúc phải sau thời gian bắt đầu.' });
    }
    if (roomIds.length === 0) {
      return res.status(400).json({ success: false, message: 'Vui lòng chọn ít nhất một tin phòng áp dụng ưu đãi.' });
    }

    const pool = await getPool();

    // Verify room ownership when landlord creates
    if (!isAdmin) {
      const ownReq = pool.request().input('uid', sql.Int, uid);
      const ph = roomIds.map((id, i) => {
        ownReq.input(`r${i}`, sql.Int, id);
        return `@r${i}`;
      });
      const ownRes = await ownReq.query(`SELECT MaTin FROM TINDANG WHERE MaChutro = @uid AND MaTin IN (${ph.join(',')})`);
      if (ownRes.recordset.length !== roomIds.length) {
        return res.status(403).json({ success: false, message: 'Bạn chỉ có thể tạo ưu đãi cho các phòng thuộc quyền quản lý của mình.' });
      }
    }

    const benTaiTro = isAdmin && req.body.benTaiTro === 'NEN_TANG' ? 'NEN_TANG' : 'CHUTRO';
    const initialStatus = isAdmin ? 'DANG_HOAT_DONG' : 'CHO_DUYET';

    const insCamp = await pool
      .request()
      .input('code', sql.VarChar, maCode)
      .input('ten', sql.NVarChar, tenUuDai)
      .input('dieuKien', sql.NVarChar, moTaDieuKien || 'Áp dụng trừ trực tiếp tiền thuê tháng đầy đủ đầu tiên khi ký thuê. Không trừ vào điện, nước, phí dịch vụ hay tiền cọc.')
      .input('benTaiTro', sql.VarChar, benTaiTro)
      .input('nguoiTao', sql.Int, uid)
      .input('loaiGiam', sql.VarChar, loaiGiam)
      .input('giaTri', sql.Int, giaTriGiam)
      .input('toiDa', sql.Int, giamToiDa)
      .input('kyApDung', sql.NVarChar, kyApDung)
      .input('giuGio', sql.Int, Math.min(168, Math.max(1, thoiGianGiuGio)))
      .input('tongSuat', sql.Int, tongSoSuat)
      .input('batDau', sql.DateTime2, batDauLuc)
      .input('ketThuc', sql.DateTime2, ketThucLuc)
      .input('status', sql.VarChar, initialStatus)
      .query(`
        INSERT INTO CHUONGTRINHUUDAI (
          MaCode, TenUuDai, MoTaDieuKien, BenTaiTro, NguoiTao,
          LoaiGiam, GiaTriGiam, GiamToiDa, KyApDung, ThoiGianGiuGio,
          TongSoSuat, BatDauLuc, KetThucLuc, TrangThai
        )
        OUTPUT INSERTED.*
        VALUES (
          @code, @ten, @dieuKien, @benTaiTro, @nguoiTao,
          @loaiGiam, @giaTri, @toiDa, @kyApDung, @giuGio,
          @tongSuat, @batDau, @ketThuc, @status
        )
      `);

    const campaign = insCamp.recordset[0];

    for (const rid of roomIds) {
      await pool
        .request()
        .input('cid', sql.Int, campaign.MaUuDai)
        .input('rid', sql.Int, rid)
        .input('agreed', sql.Bit, isAdmin ? 0 : 1)
        .input('agreedAt', sql.DateTime2, isAdmin ? null : new Date())
        .input('st', sql.VarChar, isAdmin ? 'CHO_CHU_DONG_Y' : 'AP_DUNG')
        .query(`
          INSERT INTO UUDAITINDANG (MaUuDai, MaTin, ChuTroDongY, NgayChuTroDongY, TrangThai)
          VALUES (@cid, @rid, @agreed, @agreedAt, @st)
        `);
    }

    await appendVoucherAudit(pool, {
      loaiDoiTuong: 'CHIEN_DICH',
      maDoiTuong: campaign.MaUuDai,
      trangThaiCu: null,
      trangThaiMoi: initialStatus,
      nguoiThucHien: uid,
      lyDo: isAdmin
        ? 'Quản trị viên tạo chương trình; chờ chủ trọ chấp thuận cho từng phòng.'
        : 'Chủ trọ tạo chương trình ưu đãi tháng đầu; chờ quản trị viên duyệt.',
    });

    return res.status(201).json({
      success: true,
      campaign,
      message: isAdmin
        ? 'Đã tạo chương trình. Ưu đãi chỉ hiển thị công khai trên các phòng sau khi chủ trọ xác nhận đồng ý.'
        : 'Đã tạo chương trình ưu đãi tháng đầu và gửi quản trị viên kiểm duyệt.',
    });
  } catch (err) {
    if (err.number === 2627 || err.number === 2601) {
      return res.status(409).json({ success: false, message: 'Mã ưu đãi này đã tồn tại. Vui lòng chọn mã khác.' });
    }
    console.error('[Create Campaign Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa tạo được chương trình ưu đãi.' });
  }
});

/**
 * 9. GET /api/vouchers/landlord/overview
 * Strictly CHUTRO only (Admin cannot use landlord workspace).
 */
router.get('/landlord/overview', authenticateToken, requireRoles('CHUTRO'), async (req, res) => {
  try {
    await expireOverdueVoucherHolds();
    const pool = await getPool();
    const uid = req.user.userId;

    const campaignsRes = await pool
      .request()
      .input('uid', sql.Int, uid)
      .query(`
        SELECT DISTINCT c.*, ut.MaTin, ut.ChuTroDongY, ut.TrangThai AS TrangThaiTinThamGia, t.TieuDe AS TenPhong, t.GiaThue
        FROM CHUONGTRINHUUDAI c
        JOIN UUDAITINDANG ut ON c.MaUuDai = ut.MaUuDai
        JOIN TINDANG t ON ut.MaTin = t.MaTin
        WHERE t.MaChutro = @uid
        ORDER BY c.NgayTao DESC
      `);

    const claimsRes = await pool
      .request()
      .input('uid', sql.Int, uid)
      .query(`
        SELECT y.*, c.MaCode, c.TenUuDai, t.TieuDe AS TenPhong,
               uThue.HoTen AS TenNguoiThue, uThue.SoDienThoai AS SdtNguoiThue
        FROM YEUCAUUUDAI y
        JOIN CHUONGTRINHUUDAI c ON y.MaUuDai = c.MaUuDai
        JOIN TINDANG t ON y.MaTin = t.MaTin
        JOIN NGUOIDUNG uThue ON y.MaNguoiThue = uThue.MaNguoiDung
        WHERE y.MaChutro = @uid
        ORDER BY y.NgayTao DESC
      `);

    const claims = claimsRes.recordset;
    const confirmedClaims = claims.filter((c) => c.TrangThai === 'DA_DUNG');
    const summary = {
      heldCount: claims.filter((c) => ['DANG_GIU', 'CHO_DOI_SOAT'].includes(c.TrangThai)).length,
      usedCount: confirmedClaims.length,
      disputeCount: claims.filter((c) => c.TrangThai === 'TRANH_CHAP').length,
      totalConfirmedDiscountVnd: confirmedClaims.reduce((sum, c) => sum + (c.SoTienGiam || 0), 0),
    };

    const campaignsWithPreview = campaignsRes.recordset.map((row) => {
      let previewDiscount = 0;
      try {
        previewDiscount = calculateVoucherDiscount(row.GiaThue, row).discountAmount;
      } catch {
        previewDiscount = 0;
      }
      return { ...row, previewDiscountForRoom: previewDiscount };
    });

    return res.json({
      success: true,
      summary,
      campaigns: campaignsWithPreview,
      claims,
    });
  } catch (err) {
    console.error('[Landlord Voucher Overview Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa tải được dữ liệu ưu đãi chủ trọ.' });
  }
});

/**
 * 10. POST /api/vouchers/landlord/opt-in
 * Landlord explicitly approves or declines an admin-created campaign for one of their own rooms.
 */
router.post('/landlord/opt-in', authenticateToken, requireRoles('CHUTRO'), async (req, res) => {
  try {
    const maUuDai = parseInt(req.body.maUuDai, 10);
    const maTin = parseInt(req.body.maTin, 10);
    const accept = Boolean(req.body.accept);

    const pool = await getPool();
    const roomCheck = await pool
      .request()
      .input('maTin', sql.Int, maTin)
      .input('uid', sql.Int, req.user.userId)
      .query('SELECT MaTin FROM TINDANG WHERE MaTin = @maTin AND MaChutro = @uid');

    if (roomCheck.recordset.length === 0) {
      return res.status(403).json({ success: false, message: 'Bạn không phải chủ của tin đăng này.' });
    }

    const nextState = accept ? 'AP_DUNG' : 'TU_CHOI';
    await pool
      .request()
      .input('cid', sql.Int, maUuDai)
      .input('maTin', sql.Int, maTin)
      .input('agreed', sql.Bit, accept ? 1 : 0)
      .input('st', sql.VarChar, nextState)
      .query(`
        UPDATE UUDAITINDANG
        SET ChuTroDongY = @agreed, NgayChuTroDongY = CASE WHEN @agreed = 1 THEN SYSUTCDATETIME() ELSE NULL END, TrangThai = @st
        WHERE MaUuDai = @cid AND MaTin = @maTin
      `);

    await appendVoucherAudit(pool, {
      loaiDoiTuong: 'TIN_THAM_GIA',
      maDoiTuong: maTin,
      trangThaiCu: 'CHO_CHU_DONG_Y',
      trangThaiMoi: nextState,
      nguoiThucHien: req.user.userId,
      lyDo: accept ? 'Chủ trọ đồng ý tham gia chương trình ưu đãi.' : 'Chủ trọ từ chối tham gia chương trình ưu đãi.',
      chiTiet: { maUuDai, maTin },
    });

    return res.json({
      success: true,
      message: accept ? 'Đã xác nhận tham gia ưu đãi cho phòng này.' : 'Đã từ chối tham gia ưu đãi cho phòng này.',
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa cập nhật được trạng thái tham gia ưu đãi.' });
  }
});

/**
 * 11. GET /api/vouchers/admin/overview
 */
router.get('/admin/overview', authenticateToken, requireRoles('QUANTRIVIEN'), async (req, res) => {
  try {
    await expireOverdueVoucherHolds();
    const pool = await getPool();
    const { status, code, from, to } = req.query;

    const campaignsRes = await pool.request().query(`
      SELECT c.*, u.HoTen AS TenNguoiTao,
             (SELECT COUNT(*) FROM UUDAITINDANG ut WHERE ut.MaUuDai = c.MaUuDai AND ut.TrangThai = 'AP_DUNG') AS SoPhongApDung
      FROM CHUONGTRINHUUDAI c
      JOIN NGUOIDUNG u ON c.NguoiTao = u.MaNguoiDung
      ORDER BY c.NgayTao DESC
    `);

    const claimReq = pool.request();
    let where = 'WHERE 1=1';
    if (status) {
      claimReq.input('status', sql.VarChar, status);
      where += ' AND y.TrangThai = @status';
    }
    if (code) {
      claimReq.input('code', sql.NVarChar, `%${String(code).trim()}%`);
      where += ' AND (y.MaThamChieu LIKE @code OR c.MaCode LIKE @code OR CAST(y.MaTin AS VARCHAR) LIKE @code)';
    }
    if (from) {
      claimReq.input('from', sql.DateTime2, new Date(from));
      where += ' AND y.NgayTao >= @from';
    }
    if (to) {
      claimReq.input('to', sql.DateTime2, new Date(to));
      where += ' AND y.NgayTao <= @to';
    }

    const claimsRes = await claimReq.query(`
      SELECT y.*, c.MaCode, c.TenUuDai, t.TieuDe AS TenPhong,
             uChu.HoTen AS TenChuTro, uThue.HoTen AS TenNguoiThue
      FROM YEUCAUUUDAI y
      JOIN CHUONGTRINHUUDAI c ON y.MaUuDai = c.MaUuDai
      JOIN TINDANG t ON y.MaTin = t.MaTin
      JOIN NGUOIDUNG uChu ON y.MaChutro = uChu.MaNguoiDung
      JOIN NGUOIDUNG uThue ON y.MaNguoiThue = uThue.MaNguoiDung
      ${where}
      ORDER BY y.NgayTao DESC
    `);

    const auditRes = await pool.request().query(`
      SELECT TOP 100 l.*, u.HoTen AS TenNguoiThucHien
      FROM LICHSUUUDAI l
      LEFT JOIN NGUOIDUNG u ON l.NguoiThucHien = u.MaNguoiDung
      ORDER BY l.NgayTao DESC
    `);

    const claims = claimsRes.recordset;
    const usedClaims = claims.filter((c) => c.TrangThai === 'DA_DUNG');

    return res.json({
      success: true,
      summary: {
        totalCampaigns: campaignsRes.recordset.length,
        pendingCampaigns: campaignsRes.recordset.filter((c) => c.TrangThai === 'CHO_DUYET').length,
        activeCampaigns: campaignsRes.recordset.filter((c) => c.TrangThai === 'DANG_HOAT_DONG').length,
        totalClaims: claims.length,
        disputesOpen: claims.filter((c) => c.TrangThai === 'TRANH_CHAP').length,
        usedClaims: usedClaims.length,
        totalConfirmedDiscountVnd: usedClaims.reduce((s, c) => s + (c.SoTienGiam || 0), 0),
      },
      campaigns: campaignsRes.recordset,
      claims,
      auditLogs: auditRes.recordset,
    });
  } catch (err) {
    console.error('[Admin Voucher Overview Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa tải được dữ liệu đối soát ưu đãi.' });
  }
});

/**
 * 12. PUT /api/vouchers/admin/campaigns/:id/status
 * Approve, pause, reject, or resume campaign with mandatory reason & audit log.
 */
router.put('/admin/campaigns/:id/status', authenticateToken, requireRoles('QUANTRIVIEN'), async (req, res) => {
  try {
    const cid = parseInt(req.params.id, 10);
    const { status, reason } = req.body;
    const allowed = ['DANG_HOAT_DONG', 'TAM_DUNG', 'TU_CHOI', 'KET_THUC'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ success: false, message: 'Trạng thái chiến dịch không hợp lệ.' });
    }

    const cleanReason = String(reason || '').trim();
    if (['TAM_DUNG', 'TU_CHOI'].includes(status) && cleanReason.length < 3) {
      return res.status(400).json({ success: false, message: 'Vui lòng nhập lý do khi tạm dừng hoặc từ chối chương trình ưu đãi.' });
    }

    const pool = await getPool();
    const cur = await pool
      .request()
      .input('cid', sql.Int, cid)
      .query('SELECT MaUuDai, TrangThai FROM CHUONGTRINHUUDAI WHERE MaUuDai = @cid');

    if (cur.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy chương trình ưu đãi.' });
    }

    const prevStatus = cur.recordset[0].TrangThai;
    await pool
      .request()
      .input('cid', sql.Int, cid)
      .input('st', sql.VarChar, status)
      .input('reason', sql.NVarChar, cleanReason || null)
      .query(`
        UPDATE CHUONGTRINHUUDAI
        SET TrangThai = @st, LyDoQuanTri = COALESCE(@reason, LyDoQuanTri), NgayCapNhat = SYSUTCDATETIME()
        WHERE MaUuDai = @cid
      `);

    await appendVoucherAudit(pool, {
      loaiDoiTuong: 'CHIEN_DICH',
      maDoiTuong: cid,
      trangThaiCu: prevStatus,
      trangThaiMoi: status,
      nguoiThucHien: req.user.userId,
      lyDo: cleanReason || `Cập nhật trạng thái sang ${status}`,
    });

    return res.json({ success: true, message: `Đã cập nhật trạng thái chương trình ưu đãi sang ${status}.` });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa cập nhật được chiến dịch ưu đãi.' });
  }
});

/**
 * 13. PUT /api/vouchers/admin/claims/:id/resolve
 * Admin resolves a TRANH_CHAP claim (DA_DUNG or DA_HUY) with mandatory resolution note & audit log.
 */
router.put('/admin/claims/:id/resolve', authenticateToken, requireRoles('QUANTRIVIEN'), async (req, res) => {
  const claimId = parseInt(req.params.id, 10);
  const { resolution, note } = req.body; // resolution: 'DA_DUNG' | 'DA_HUY'
  const cleanNote = String(note || '').trim();

  if (!['DA_DUNG', 'DA_HUY'].includes(resolution)) {
    return res.status(400).json({ success: false, message: 'Kết quả xử lý tranh chấp phải là DA_DUNG hoặc DA_HUY.' });
  }
  if (cleanNote.length < 5) {
    return res.status(400).json({ success: false, message: 'Vui lòng ghi rõ căn cứ xử lý tranh chấp (tối thiểu 5 ký tự).' });
  }

  const pool = await getPool();
  const tx = new sql.Transaction(pool);

  try {
    await tx.begin(sql.ISOLATION_LEVEL.READ_COMMITTED);

    const cRes = await new sql.Request(tx)
      .input('id', sql.Int, claimId)
      .query('SELECT * FROM YEUCAUUUDAI WITH (UPDLOCK, HOLDLOCK) WHERE MaYeuCau = @id');

    if (cRes.recordset.length === 0) {
      await tx.rollback();
      return res.status(404).json({ success: false, message: 'Không tìm thấy yêu cầu ưu đãi.' });
    }

    const claim = cRes.recordset[0];
    if (claim.TrangThai !== 'TRANH_CHAP') {
      await tx.rollback();
      return res.status(409).json({ success: false, message: 'Chỉ xử lý tranh chấp cho yêu cầu đang ở trạng thái TRANH_CHAP.' });
    }

    if (resolution === 'DA_DUNG') {
      await new sql.Request(tx)
        .input('id', sql.Int, claimId)
        .input('note', sql.NVarChar, cleanNote)
        .input('adminId', sql.Int, req.user.userId)
        .query(`
          UPDATE YEUCAUUUDAI
          SET TrangThai = 'DA_DUNG', KetQuaXuLyQuanTri = @note, NguoiXuLyQuanTri = @adminId,
              NgayXuLyQuanTri = SYSUTCDATETIME(), NgayCapNhat = SYSUTCDATETIME()
          WHERE MaYeuCau = @id
        `);

      await new sql.Request(tx)
        .input('cid', sql.Int, claim.MaUuDai)
        .query(`
          UPDATE CHUONGTRINHUUDAI
          SET SoSuatDaDung = SoSuatDaDung + 1, NgayCapNhat = SYSUTCDATETIME()
          WHERE MaUuDai = @cid AND SoSuatDaDung < TongSoSuat
        `);
    } else {
      await new sql.Request(tx)
        .input('id', sql.Int, claimId)
        .input('note', sql.NVarChar, cleanNote)
        .input('adminId', sql.Int, req.user.userId)
        .query(`
          UPDATE YEUCAUUUDAI
          SET TrangThai = 'DA_HUY', KetQuaXuLyQuanTri = @note, NguoiXuLyQuanTri = @adminId,
              NgayXuLyQuanTri = SYSUTCDATETIME(), DaHoanSuat = 1, NgayCapNhat = SYSUTCDATETIME()
          WHERE MaYeuCau = @id
        `);

      if (!claim.DaHoanSuat) {
        await new sql.Request(tx)
          .input('cid', sql.Int, claim.MaUuDai)
          .query(`
            UPDATE CHUONGTRINHUUDAI
            SET SoSuatDaGiu = CASE WHEN SoSuatDaGiu > 0 THEN SoSuatDaGiu - 1 ELSE 0 END,
                NgayCapNhat = SYSUTCDATETIME()
            WHERE MaUuDai = @cid
          `);
      }
    }

    await appendVoucherAudit(tx, {
      loaiDoiTuong: 'YEU_CAU',
      maDoiTuong: claimId,
      trangThaiCu: 'TRANH_CHAP',
      trangThaiMoi: resolution,
      nguoiThucHien: req.user.userId,
      lyDo: cleanNote,
    });

    await tx.commit();
    return res.json({ success: true, message: `Đã xử lý tranh chấp và chuyển yêu cầu sang ${resolution}.` });
  } catch (err) {
    try {
      await tx.rollback();
    } catch {
      // ignore
    }
    return res.status(500).json({ success: false, message: 'Chưa xử lý được tranh chấp.' });
  }
});

/**
 * 14. GET /api/vouchers/admin/export-csv
 * Export voucher reconciliation report for date range.
 */
router.get('/admin/export-csv', authenticateToken, requireRoles('QUANTRIVIEN'), async (req, res) => {
  try {
    const pool = await getPool();
    const { from, to } = req.query;
    const q = pool.request();
    let where = 'WHERE 1=1';
    if (from) {
      q.input('from', sql.DateTime2, new Date(from));
      where += ' AND y.NgayTao >= @from';
    }
    if (to) {
      q.input('to', sql.DateTime2, new Date(to));
      where += ' AND y.NgayTao <= @to';
    }

    const rows = await q.query(`
      SELECT y.MaThamChieu, c.MaCode, y.MaTin, y.TrangThai, y.GiaThueGoc, y.SoTienGiam,
             y.GiaThueThangDau, y.BenTaiTro, y.NgayTao, y.ChuTroXacNhanLuc, y.NguoiThueXacNhanLuc
      FROM YEUCAUUUDAI y
      JOIN CHUONGTRINHUUDAI c ON y.MaUuDai = c.MaUuDai
      ${where}
      ORDER BY y.NgayTao DESC
    `);

    const header = 'MaThamChieu,MaCode,MaTin,TrangThai,GiaThueGoc,SoTienGiam,GiaThueThangDau,BenTaiTro,NgayTao,ChuTroXacNhanLuc,NguoiThueXacNhanLuc';
    const lines = rows.recordset.map((r) =>
      [
        r.MaThamChieu,
        r.MaCode,
        r.MaTin,
        r.TrangThai,
        r.GiaThueGoc,
        r.SoTienGiam,
        r.GiaThueThangDau,
        r.BenTaiTro,
        r.NgayTao ? new Date(r.NgayTao).toISOString() : '',
        r.ChuTroXacNhanLuc ? new Date(r.ChuTroXacNhanLuc).toISOString() : '',
        r.NguoiThueXacNhanLuc ? new Date(r.NguoiThueXacNhanLuc).toISOString() : '',
      ].join(',')
    );

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="safestay-voucher-reconciliation.csv"');
    return res.send('\uFEFF' + [header, ...lines].join('\n'));
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa xuất được báo cáo CSV.' });
  }
});

/**
 * 15. POST /api/vouchers/expire-holds
 * Admin or test-callable idempotent expiry trigger.
 */
router.post('/expire-holds', authenticateToken, requireRoles('QUANTRIVIEN'), async (req, res) => {
  try {
    const result = await expireOverdueVoucherHolds();
    return res.json({ success: true, ...result });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa chạy được tác vụ hết hạn ưu đãi.' });
  }
});

module.exports = router;

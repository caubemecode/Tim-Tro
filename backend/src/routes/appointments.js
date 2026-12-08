const express = require('express');
const { getPool, sql } = require('../config/db');
const { authenticateToken } = require('../middleware/auth');
const { isListingPubliclyAvailable } = require('../utils/listingVisibility');

const router = express.Router();

const BOOKING_RULES = {
  minHourVN: 7,
  maxHourVN: 20,
  minLeadHours: 2,
  maxAdvanceDays: 14,
  timezone: 'Asia/Ho_Chi_Minh',
  slotConflictMinutes: 30,
};

/**
 * Parses a Vietnam-local date ("YYYY-MM-DD") and time ("HH:mm") into a UTC Date object
 * independently of the server's OS timezone (works identically whether server is UTC or +07:00).
 */
function parseVietnamDateTime(dateStr, timeStr, nowDate = new Date()) {
  const cleanDate = String(dateStr || '').trim();
  const cleanTime = String(timeStr || '').trim().slice(0, 5);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
    return { valid: false, message: 'Ngày hẹn không đúng định dạng (YYYY-MM-DD).' };
  }
  if (!/^\d{2}:\d{2}$/.test(cleanTime)) {
    return { valid: false, message: 'Giờ hẹn không đúng định dạng (HH:mm).' };
  }

  const [hour, minute] = cleanTime.split(':').map((v) => parseInt(v, 10));
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return { valid: false, message: 'Giờ hẹn không hợp lệ.' };
  }

  if (hour < BOOKING_RULES.minHourVN || hour > BOOKING_RULES.maxHourVN || (hour === BOOKING_RULES.maxHourVN && minute > 0)) {
    return { valid: false, message: 'Giờ hẹn xem phòng chỉ hỗ trợ từ 07:00 đến 20:00 (giờ Việt Nam).' };
  }

  const utcDate = new Date(`${cleanDate}T${cleanTime}:00+07:00`);
  if (Number.isNaN(utcDate.getTime())) {
    return { valid: false, message: 'Ngày giờ hẹn không hợp lệ.' };
  }

  // Verify calendar rollover (e.g. 2026-02-31)
  const checkVN = new Date(utcDate.getTime() + 7 * 60 * 60 * 1000);
  const checkDateStr = checkVN.toISOString().slice(0, 10);
  if (checkDateStr !== cleanDate) {
    return { valid: false, message: 'Ngày hẹn không tồn tại trong lịch.' };
  }

  const diffHours = (utcDate.getTime() - nowDate.getTime()) / (1000 * 60 * 60);
  if (diffHours < 0) {
    return { valid: false, message: 'Không thể đặt lịch xem phòng vào thời gian đã qua.' };
  }
  if (diffHours < BOOKING_RULES.minLeadHours) {
    return { valid: false, message: 'Vui lòng đặt lịch trước ít nhất 2 giờ để chủ trọ sắp xếp đón tiếp.' };
  }
  if (diffHours > BOOKING_RULES.maxAdvanceDays * 24) {
    return { valid: false, message: 'Chỉ hỗ trợ đặt lịch xem phòng trong vòng tối đa 14 ngày tới.' };
  }

  return { valid: true, utcDate, cleanDate, cleanTime: `${cleanTime}:00` };
}

/**
 * 1. GET /api/appointments/rules
 * Public rules endpoint so UI can display rules before submit.
 */
router.get('/rules', (req, res) => {
  return res.json({ success: true, rules: BOOKING_RULES });
});

/**
 * 2. POST /api/appointments
 * Transactional appointment creation checking availability, approval, expiry, ownership,
 * duplicate active booking, and slot conflict.
 */
router.post('/', authenticateToken, async (req, res) => {
  let tx;
  try {
    if (req.user.VaiTro === 'QUANTRIVIEN') {
      return res.status(403).json({
        success: false,
        message: 'Tài khoản quản trị viên không dùng để đặt lịch xem phòng.',
      });
    }

    const maTin = parseInt(req.body.maTin, 10);
    const { ngayXem, gioXem, soDienThoaiLienHe, loiNhan } = req.body;

    if (!Number.isInteger(maTin) || maTin <= 0 || !ngayXem || !gioXem) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng chọn đầy đủ ngày và giờ xem phòng.',
      });
    }

    const parsedTime = parseVietnamDateTime(ngayXem, gioXem);
    if (!parsedTime.valid) {
      return res.status(400).json({ success: false, message: parsedTime.message });
    }

    const pool = await getPool();
    tx = new sql.Transaction(pool);
    await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);

    const roomRes = await new sql.Request(tx)
      .input('maTin', sql.Int, maTin)
      .query(`
        SELECT MaTin, MaChutro, TieuDe, TrangThai, PhongTrong, NgayHetHan
        FROM TINDANG WITH (UPDLOCK, HOLDLOCK)
        WHERE MaTin = @maTin
      `);

    if (roomRes.recordset.length === 0) {
      await tx.rollback();
      return res.status(404).json({ success: false, message: 'Tin không còn hiển thị.' });
    }

    const room = roomRes.recordset[0];
    if (!isListingPubliclyAvailable(room)) {
      await tx.rollback();
      const reason =
        room.TrangThai !== 'DA_DUYET'
          ? 'Tin đăng hiện chưa được công khai hoặc đã ngừng hiển thị.'
          : !room.PhongTrong
          ? 'Phòng này đã được đánh dấu hết phòng, không thể đặt lịch xem mới.'
          : 'Tin đăng đã hết hạn hiển thị.';
      return res.status(409).json({ success: false, code: 'ROOM_UNAVAILABLE', message: reason });
    }

    if (room.MaChutro === req.user.userId) {
      await tx.rollback();
      return res.status(400).json({
        success: false,
        message: 'Bạn không thể tự đặt lịch xem chính phòng của mình.',
      });
    }

    // Prevent duplicate active appointment for same tenant on same room
    const dupRes = await new sql.Request(tx)
      .input('maTin', sql.Int, maTin)
      .input('uid', sql.Int, req.user.userId)
      .query(`
        SELECT MaLich FROM LICHXEMPHONG
        WHERE MaTin = @maTin AND MaNguoiThue = @uid
          AND TrangThai IN ('CHO_XAC_NHAN', 'DA_XAC_NHAN', 'DE_XUAT_GIO_KHAC')
      `);

    if (dupRes.recordset.length > 0) {
      await tx.rollback();
      return res.status(409).json({
        success: false,
        code: 'DUPLICATE_APPOINTMENT',
        message: 'Bạn đã có một lịch hẹn đang chờ hoặc đã xác nhận cho phòng này. Hãy kiểm tra trong mục Lịch xem phòng.',
      });
    }

    const conflictRes = await new sql.Request(tx)
      .input('maChutro', sql.Int, room.MaChutro)
      .input('slotUtc', sql.DateTime2, parsedTime.utcDate)
      .input('windowMins', sql.Int, BOOKING_RULES.slotConflictMinutes)
      .query(`
        SELECT TOP 1 MaLich
        FROM LICHXEMPHONG
        WHERE MaChutro = @maChutro
          AND TrangThai IN ('CHO_XAC_NHAN', 'DA_XAC_NHAN')
          AND ThoiGianXemUTC IS NOT NULL
          AND ABS(DATEDIFF(minute, ThoiGianXemUTC, @slotUtc)) < @windowMins
      `);

    if (conflictRes.recordset.length > 0) {
      await tx.rollback();
      return res.status(409).json({
        success: false,
        code: 'SLOT_CONFLICT',
        message: 'Khung giờ này chủ trọ đã có lịch hẹn khác. Vui lòng chọn giờ cách ít nhất 30 phút.',
      });
    }

    const phoneToSave = String(soDienThoaiLienHe || '').trim() || null;
    const noteToSave = String(loiNhan || '').trim() || null;

    const ins = await new sql.Request(tx)
      .input('maTin', sql.Int, maTin)
      .input('maNguoiThue', sql.Int, req.user.userId)
      .input('maChutro', sql.Int, room.MaChutro)
      .input('ngayXem', sql.Date, parsedTime.cleanDate)
      .input('gioXem', sql.VarChar, parsedTime.cleanTime)
      .input('thoiGianUtc', sql.DateTime2, parsedTime.utcDate)
      .input('sdt', sql.VarChar, phoneToSave)
      .input('loiNhan', sql.NVarChar, noteToSave)
      .query(`
        INSERT INTO LICHXEMPHONG (
          MaTin, MaNguoiThue, MaChutro, NgayXem, GioXem, ThoiGianXemUTC,
          SoDienThoaiLienHe, LoiNhan, TrangThai
        )
        OUTPUT INSERTED.*
        VALUES (
          @maTin, @maNguoiThue, @maChutro, @ngayXem, CAST(@gioXem AS TIME), @thoiGianUtc,
          @sdt, @loiNhan, 'CHO_XAC_NHAN'
        )
      `);

    await new sql.Request(tx)
      .input('maTin', sql.Int, maTin)
      .query('UPDATE TINDANG SET LuotLienHe = LuotLienHe + 1 WHERE MaTin = @maTin');

    await new sql.Request(tx)
      .input('uid', sql.Int, room.MaChutro)
      .input('tieuDe', sql.NVarChar, 'Có lịch hẹn xem phòng mới')
      .input(
        'noiDung',
        sql.NVarChar,
        `Người thuê ${req.user.HoTen} hẹn xem "${room.TieuDe}" lúc ${parsedTime.cleanTime.slice(0, 5)} ngày ${parsedTime.cleanDate}.`
      )
      .query(`
        INSERT INTO THONGBAO (MaNguoiDung, LoaiThongBao, TieuDe, NoiDung, DuongDan)
        VALUES (@uid, 'LICH_HEN', @tieuDe, @noiDung, '/landlord')
      `);

    await tx.commit();

    return res.status(201).json({
      success: true,
      message: 'Đã gửi lịch hẹn. Trạng thái hiện tại: Đang chờ chủ trọ.',
      appointment: ins.recordset[0],
    });
  } catch (err) {
    if (tx) {
      try {
        await tx.rollback();
      } catch {
        // already rolled back
      }
    }
    console.error('[Create Appointment Error]', err.message);
    return res.status(500).json({
      success: false,
      message: 'Chưa gửi được lịch hẹn. Vui lòng thử lại.',
    });
  }
});

/**
 * 3. GET /api/appointments/my
 * Returns only the authenticated user's appointments (tenant or landlord view).
 */
router.get('/my', authenticateToken, async (req, res) => {
  try {
    const pool = await getPool();
    const uid = req.user.userId;

    const result = await pool
      .request()
      .input('uid', sql.Int, uid)
      .query(`
        SELECT l.*, t.TieuDe AS TenPhong, t.DiaChiChiTiet, t.GiaThue, t.PhongTrong, t.TrangThai AS TrangThaiTin,
               uChu.HoTen AS TenChuTro, uChu.SoDienThoai AS SdtChuTro,
               uThue.HoTen AS TenNguoiThue, uThue.SoDienThoai AS SdtNguoiThue
        FROM LICHXEMPHONG l
        JOIN TINDANG t ON l.MaTin = t.MaTin
        JOIN NGUOIDUNG uChu ON l.MaChutro = uChu.MaNguoiDung
        JOIN NGUOIDUNG uThue ON l.MaNguoiThue = uThue.MaNguoiDung
        WHERE l.MaNguoiThue = @uid OR l.MaChutro = @uid
        ORDER BY l.NgayTao DESC
      `);

    return res.json({ success: true, appointments: result.recordset });
  } catch (err) {
    console.error('[Get Appointments Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa tải được danh sách lịch hẹn.' });
  }
});

/**
 * 4. PUT /api/appointments/:id/status
 * Strict role & state transition validation.
 * Landlord: DA_XAC_NHAN, TU_CHOI (requires reason), DE_XUAT_GIO_KHAC (requires valid new date/time), DA_HOAN_THANH (from DA_XAC_NHAN).
 * Tenant: DA_HUY, CHAP_NHAN_GIO_MOI (from DE_XUAT_GIO_KHAC -> DA_XAC_NHAN).
 */
router.put('/:id/status', authenticateToken, async (req, res) => {
  try {
    const apptId = parseInt(req.params.id, 10);
    const { status, reason, ngayDeXuatMoi, gioDeXuatMoi } = req.body;

    if (!Number.isInteger(apptId) || apptId <= 0) {
      return res.status(400).json({ success: false, message: 'Mã lịch hẹn không hợp lệ.' });
    }

    const pool = await getPool();
    const apptRes = await pool
      .request()
      .input('id', sql.Int, apptId)
      .query(`
        SELECT l.*, t.TieuDe AS TenPhong, t.PhongTrong, t.TrangThai AS TrangThaiTin
        FROM LICHXEMPHONG l
        JOIN TINDANG t ON l.MaTin = t.MaTin
        WHERE l.MaLich = @id
      `);

    if (apptRes.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy lịch hẹn.' });
    }

    const appt = apptRes.recordset[0];
    const uid = req.user.userId;
    const isLandlord = appt.MaChutro === uid;
    const isTenant = appt.MaNguoiThue === uid;

    if (!isLandlord && !isTenant) {
      return res.status(403).json({
        success: false,
        message: 'Bạn không có quyền thao tác trên lịch hẹn này.',
      });
    }

    let nextStatus = status;
    let notifyUserId = isLandlord ? appt.MaNguoiThue : appt.MaChutro;
    let notifyTitle = 'Cập nhật lịch xem phòng';
    let notifyBody = '';

    if (isLandlord) {
      if (status === 'DA_XAC_NHAN') {
        if (appt.TrangThai !== 'CHO_XAC_NHAN') {
          return res.status(409).json({ success: false, message: 'Chỉ có thể xác nhận lịch đang chờ phản hồi.' });
        }
        if (!appt.PhongTrong || appt.TrangThaiTin !== 'DA_DUYET') {
          return res.status(409).json({
            success: false,
            message: 'Phòng hiện không còn trống hoặc đã ẩn nên không thể xác nhận lịch xem.',
          });
        }
        await pool
          .request()
          .input('id', sql.Int, apptId)
          .query(`UPDATE LICHXEMPHONG SET TrangThai = 'DA_XAC_NHAN', NgayCapNhat = GETDATE() WHERE MaLich = @id`);
        notifyBody = `Chủ trọ đã xác nhận lịch xem phòng "${appt.TenPhong}".`;
      } else if (status === 'TU_CHOI') {
        if (!['CHO_XAC_NHAN', 'DA_XAC_NHAN', 'DE_XUAT_GIO_KHAC'].includes(appt.TrangThai)) {
          return res.status(409).json({ success: false, message: 'Không thể từ chối lịch ở trạng thái hiện tại.' });
        }
        const cleanReason = String(reason || '').trim();
        if (cleanReason.length < 3) {
          return res.status(400).json({ success: false, message: 'Vui lòng nhập lý do từ chối lịch hẹn.' });
        }
        await pool
          .request()
          .input('id', sql.Int, apptId)
          .input('reason', sql.NVarChar, cleanReason)
          .query(`UPDATE LICHXEMPHONG SET TrangThai = 'TU_CHOI', LyDo = @reason, NgayCapNhat = GETDATE() WHERE MaLich = @id`);
        notifyBody = `Chủ trọ đã từ chối lịch xem "${appt.TenPhong}". Lý do: ${cleanReason}`;
      } else if (status === 'DE_XUAT_GIO_KHAC') {
        if (!['CHO_XAC_NHAN', 'DA_XAC_NHAN'].includes(appt.TrangThai)) {
          return res.status(409).json({ success: false, message: 'Không thể đề xuất giờ khác ở trạng thái này.' });
        }
        const parsedNew = parseVietnamDateTime(ngayDeXuatMoi, gioDeXuatMoi);
        if (!parsedNew.valid) {
          return res.status(400).json({ success: false, message: parsedNew.message });
        }
        const note = String(reason || '').trim() || null;
        await pool
          .request()
          .input('id', sql.Int, apptId)
          .input('ngayMoi', sql.Date, parsedNew.cleanDate)
          .input('gioMoi', sql.VarChar, parsedNew.cleanTime.slice(0, 5))
          .input('reason', sql.NVarChar, note)
          .query(`
            UPDATE LICHXEMPHONG
            SET TrangThai = 'DE_XUAT_GIO_KHAC',
                NgayDeXuatMoi = @ngayMoi,
                GioDeXuatMoi = @gioMoi,
                NguoiDeXuat = 'CHUTRO',
                LyDo = COALESCE(@reason, LyDo),
                NgayCapNhat = GETDATE()
            WHERE MaLich = @id
          `);
        notifyBody = `Chủ trọ đề xuất dời lịch xem "${appt.TenPhong}" sang ${parsedNew.cleanTime.slice(0, 5)} ngày ${parsedNew.cleanDate}.`;
      } else if (status === 'DA_HOAN_THANH') {
        if (appt.TrangThai !== 'DA_XAC_NHAN') {
          return res.status(409).json({
            success: false,
            message: 'Chỉ có thể đánh dấu đã xem phòng sau khi lịch đã được xác nhận.',
          });
        }
        await pool
          .request()
          .input('id', sql.Int, apptId)
          .query(`UPDATE LICHXEMPHONG SET TrangThai = 'DA_HOAN_THANH', NgayCapNhat = GETDATE() WHERE MaLich = @id`);
        notifyBody = `Buổi xem phòng "${appt.TenPhong}" đã được ghi nhận hoàn thành.`;
      } else {
        return res.status(403).json({ success: false, message: 'Chủ trọ không thể thực hiện trạng thái này.' });
      }
    } else if (isTenant) {
      if (status === 'DA_HUY') {
        if (!['CHO_XAC_NHAN', 'DA_XAC_NHAN', 'DE_XUAT_GIO_KHAC'].includes(appt.TrangThai)) {
          return res.status(409).json({ success: false, message: 'Không thể hủy lịch hẹn đã kết thúc.' });
        }
        const cleanReason = String(reason || '').trim() || 'Người thuê hủy lịch';
        await pool
          .request()
          .input('id', sql.Int, apptId)
          .input('reason', sql.NVarChar, cleanReason)
          .query(`UPDATE LICHXEMPHONG SET TrangThai = 'DA_HUY', LyDo = @reason, NgayCapNhat = GETDATE() WHERE MaLich = @id`);
        notifyBody = `Người thuê đã hủy lịch xem phòng "${appt.TenPhong}".`;
      } else if (status === 'CHAP_NHAN_GIO_MOI') {
        if (appt.TrangThai !== 'DE_XUAT_GIO_KHAC' || !appt.NgayDeXuatMoi || !appt.GioDeXuatMoi) {
          return res.status(409).json({
            success: false,
            message: 'Lịch hẹn hiện không có đề xuất giờ mới để chấp nhận.',
          });
        }
        if (!appt.PhongTrong || appt.TrangThaiTin !== 'DA_DUYET') {
          return res.status(409).json({
            success: false,
            message: 'Phòng hiện đã hết phòng, vui lòng hủy lịch này hoặc tìm phòng khác.',
          });
        }
        const dateStr = new Date(appt.NgayDeXuatMoi).toISOString().slice(0, 10);
        const timeStr =
          appt.GioDeXuatMoi instanceof Date
            ? appt.GioDeXuatMoi.toISOString().slice(11, 16)
            : String(appt.GioDeXuatMoi).slice(0, 5);
        const parsedAccepted = parseVietnamDateTime(dateStr, timeStr);
        if (!parsedAccepted.valid) {
          return res.status(400).json({
            success: false,
            message: 'Giờ đề xuất đã quá hạn hoặc không còn hợp lệ. Vui lòng hủy và đặt lịch mới.',
          });
        }
        nextStatus = 'DA_XAC_NHAN';
        await pool
          .request()
          .input('id', sql.Int, apptId)
          .input('ngayXem', sql.Date, parsedAccepted.cleanDate)
          .input('gioXem', sql.VarChar, parsedAccepted.cleanTime)
          .input('utc', sql.DateTime2, parsedAccepted.utcDate)
          .query(`
            UPDATE LICHXEMPHONG
            SET TrangThai = 'DA_XAC_NHAN',
                NgayXem = @ngayXem,
                GioXem = CAST(@gioXem AS TIME),
                ThoiGianXemUTC = @utc,
                NgayCapNhat = GETDATE()
            WHERE MaLich = @id
          `);
        notifyBody = `Người thuê đã đồng ý giờ xem mới (${timeStr} ngày ${dateStr}) cho "${appt.TenPhong}".`;
      } else {
        return res.status(403).json({
          success: false,
          message: 'Người thuê chỉ có thể hủy lịch hoặc đồng ý giờ mới chủ trọ đề xuất.',
        });
      }
    }

    if (notifyBody) {
      await pool
        .request()
        .input('uid', sql.Int, notifyUserId)
        .input('tieuDe', sql.NVarChar, notifyTitle)
        .input('noiDung', sql.NVarChar, notifyBody)
        .input('link', sql.NVarChar, isLandlord ? '/profile' : '/landlord')
        .query(`
          INSERT INTO THONGBAO (MaNguoiDung, LoaiThongBao, TieuDe, NoiDung, DuongDan)
          VALUES (@uid, 'LICH_HEN', @tieuDe, @noiDung, @link)
        `);
    }

    return res.json({
      success: true,
      status: nextStatus,
      message: 'Đã cập nhật trạng thái lịch hẹn.',
    });
  } catch (err) {
    console.error('[Update Appointment Status Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa cập nhật được lịch hẹn. Vui lòng thử lại.' });
  }
});

module.exports = router;
module.exports.parseVietnamDateTime = parseVietnamDateTime;
module.exports.BOOKING_RULES = BOOKING_RULES;

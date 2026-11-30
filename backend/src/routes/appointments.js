const express = require('express');
const router = express.Router();
const { query } = require('../config/db');
const { authenticateJWT } = require('../middleware/auth');

router.use(authenticateJWT);

/**
 * POST /api/appointments - Book a viewing appointment
 */
router.post('/', async (req, res) => {
  try {
    const userId = req.user.MaNguoiDung;
    const { maTin, ngayXem, gioXem, loiNhan, soDienThoaiLienHe } = req.body;

    if (!maTin || !ngayXem || !gioXem || !soDienThoaiLienHe) {
      return res.status(400).json({ success: false, message: 'Vui lòng điền đầy đủ ngày, giờ xem phòng và số điện thoại liên hệ.' });
    }

    // Check room exists
    const roomRes = await query(`SELECT MaTin, MaChutro, TieuDe, PhongTrong FROM [dbo].[TINDANG] WHERE MaTin = @maTin`, { maTin: parseInt(maTin, 10) });
    if (roomRes.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy phòng trọ này.' });
    }
    const room = roomRes.recordset[0];

    // Cannot book own room
    if (room.MaChutro === userId) {
      return res.status(400).json({ success: false, message: 'Bạn không thể đặt lịch xem phòng của chính mình.' });
    }

    // Rule 1: Time must be within 07:00 to 21:00
    const [hours, minutes] = gioXem.split(':').map(Number);
    if (hours < 7 || hours > 21 || (hours === 21 && minutes > 0)) {
      return res.status(400).json({ success: false, message: 'Khung giờ xem phòng cho phép từ 07:00 đến 21:00.' });
    }

    // Rule 2 & 3: Must be at least 2 hours in advance and not exceed 14 days in the future
    const appointmentDateTime = new Date(`${ngayXem}T${gioXem}`);
    const now = new Date();
    const twoHoursFromNow = new Date(now.getTime() + 2 * 60 * 60 * 1000);
    const fourteenDaysFromNow = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

    if (appointmentDateTime < twoHoursFromNow) {
      return res.status(400).json({ success: false, message: 'Giờ hẹn xem phòng phải cách thời điểm hiện tại ít nhất 2 giờ để chủ trọ kịp sắp xếp.' });
    }

    if (appointmentDateTime > fourteenDaysFromNow) {
      return res.status(400).json({ success: false, message: 'Ngày hẹn không được vượt quá 14 ngày kể từ hôm nay.' });
    }

    // Rule 4: Prevent duplicate active appointment for same user and same room
    const dupRes = await query(
      `SELECT MaLich FROM [dbo].[LICHXEMPHONG]
       WHERE MaTin = @maTin AND MaNguoiThue = @userId AND TrangThai IN ('CHO_XAC_NHAN', 'DA_XAC_NHAN')`,
      { maTin: room.MaTin, userId }
    );

    if (dupRes.recordset.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Bạn đang có một lịch hẹn xem phòng này đang chờ xác nhận hoặc đã được duyệt. Không thể tạo thêm lịch trùng lặp.'
      });
    }

    // Insert appointment
    const insertRes = await query(
      `INSERT INTO [dbo].[LICHXEMPHONG] (MaTin, MaNguoiThue, MaChutro, NgayXem, GioXem, LoiNhan, SoDienThoaiLienHe, TrangThai)
       OUTPUT INSERTED.MaLich
       VALUES (@maTin, @userId, @maChutro, @ngayXem, @gioXem, @loiNhan, @soDienThoaiLienHe, 'CHO_XAC_NHAN')`,
      {
        maTin: room.MaTin,
        userId,
        maChutro: room.MaChutro,
        ngayXem,
        gioXem,
        loiNhan: loiNhan || '',
        soDienThoaiLienHe
      }
    );

    // Notify landlord
    await query(
      `INSERT INTO [dbo].[THONGBAO] (MaNguoiDung, TieuDe, NoiDung, LoaiThongBao, DuongDan)
       VALUES (@chutroId, N'Có yêu cầu đặt lịch xem phòng mới', @noiDung, 'LICH_XEM', '/landlord')`,
      {
        chutroId: room.MaChutro,
        noiDung: `Người thuê đã đặt lịch xem phòng "${room.TieuDe}" vào lúc ${gioXem} ngày ${ngayXem}.`
      }
    );

    return res.status(201).json({
      success: true,
      message: 'Đặt lịch xem phòng thành công! Chủ trọ sẽ phản hồi xác nhận sớm nhất.',
      appointmentId: insertRes.recordset[0].MaLich
    });
  } catch (err) {
    console.error('Book appointment error:', err);
    return res.status(500).json({ success: false, message: 'Lỗi đặt lịch: ' + err.message });
  }
});

/**
 * GET /api/appointments/my - Get user's viewing appointments
 */
router.get('/my', async (req, res) => {
  try {
    const userId = req.user.MaNguoiDung;
    const result = await query(
      `SELECT l.*, t.TieuDe AS TenPhong, t.DiaChiChiTiet, nd.HoTen AS TenChuTro, nd.SoDienThoai AS SdtChuTro
       FROM [dbo].[LICHXEMPHONG] l
       INNER JOIN [dbo].[TINDANG] t ON l.MaTin = t.MaTin
       INNER JOIN [dbo].[NGUOIDUNG] nd ON l.MaChutro = nd.MaNguoiDung
       WHERE l.MaNguoiThue = @userId
       ORDER BY l.NgayXem DESC, l.GioXem DESC`,
      { userId }
    );

    return res.json({ success: true, appointments: result.recordset });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * PUT /api/appointments/:id/status - Landlord / User updates appointment
 */
router.put('/:id/status', async (req, res) => {
  try {
    const appointmentId = parseInt(req.params.id, 10);
    const { status, reason, newProposedTime } = req.body;
    const userId = req.user.MaNguoiDung;

    const allowed = ['DA_XAC_NHAN', 'TU_CHOI', 'DE_XUAT_GIO_KHAC', 'DA_HOAN_THANH', 'DA_HUY'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ success: false, message: 'Trạng thái không hợp lệ.' });
    }

    await query(
      `UPDATE [dbo].[LICHXEMPHONG]
       SET TrangThai = @status,
           LyDo = @reason,
           GioDeXuatMoi = @newProposedTime,
           NgayCapNhat = GETDATE()
       WHERE MaLich = @appointmentId AND (MaChutro = @userId OR MaNguoiThue = @userId)`,
      {
        status,
        reason: reason || null,
        newProposedTime: newProposedTime || null,
        appointmentId,
        userId
      }
    );

    return res.json({ success: true, message: 'Cập nhật trạng thái lịch hẹn thành công!' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;

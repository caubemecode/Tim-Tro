const express = require('express');
const router = express.Router();
const { query } = require('../config/db');
const { authenticateJWT } = require('../middleware/auth');

router.use(authenticateJWT);

/**
 * POST /api/transactions/deposit - Create a deposit request
 */
router.post('/deposit', async (req, res) => {
  try {
    const userId = req.user.MaNguoiDung;
    const { maTin, soTienCoc, dieuKien } = req.body;

    if (!maTin || !soTienCoc) {
      return res.status(400).json({ success: false, message: 'Vui lòng cung cấp mã phòng và số tiền cọc.' });
    }

    // Check profile completion (prompt requirement: must complete profile before sensitive transaction)
    if (!req.user.HoanThienHoSo) {
      return res.status(403).json({
        success: false,
        requireProfileCompletion: true,
        message: 'Bạn cần hoàn thiện thông tin liên hệ trong hồ sơ cá nhân trước khi thực hiện giao dịch đặt cọc giữ phòng.'
      });
    }

    const roomRes = await query(`SELECT MaTin, MaChutro, TieuDe, TienCoc, PhongTrong FROM [dbo].[TINDANG] WHERE MaTin = @maTin`, { maTin: parseInt(maTin, 10) });
    if (roomRes.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy phòng trọ.' });
    }
    const room = roomRes.recordset[0];

    const depositCode = 'DEP_' + Date.now().toString(36).toUpperCase();

    const insertRes = await query(
      `INSERT INTO [dbo].[DATCOC] (MaTin, MaNguoiThue, MaChutro, SoTienCoc, DieuKien, TrangThai, MaGiaoDich)
       OUTPUT INSERTED.MaDatCoc
       VALUES (@maTin, @userId, @chutroId, @soTienCoc, @dieuKien, 'CHO_THANH_TOAN', @depositCode)`,
      {
        maTin: room.MaTin,
        userId,
        chutroId: room.MaChutro,
        soTienCoc: parseFloat(soTienCoc),
        dieuKien: dieuKien || 'Tiền đặt cọc giữ phòng trong 7 ngày. Hoàn lại 100% nếu phát hiện phòng không đúng mô tả khi nhận phòng.',
        depositCode
      }
    );

    const depositId = insertRes.recordset[0].MaDatCoc;

    // Create VietQR payload format for display
    const qrInfo = {
      bankName: 'Ngân hàng TMCP Quân Đội (MB Bank)',
      accountNumber: '0912345678',
      accountName: 'CONG TY SAFESTAY VIETNAM',
      amount: parseFloat(soTienCoc),
      description: `SAFESTAY COC PHONG ${room.MaTin} ${depositCode}`,
      qrImageUrl: `https://api.vietqr.io/image/970422-0912345678-compact2.jpg?amount=${soTienCoc}&addInfo=SAFESTAY%20COC%20${depositCode}&accountName=SAFESTAY%20VIETNAM`,
      sandboxNotice: 'CHẾ ĐỘ THỬ NGHIỆM (SANDBOX): Quý khách có thể bấm nút "Mô phỏng thanh toán thành công" để kiểm thử luồng nghiệp vụ.'
    };

    return res.status(201).json({
      success: true,
      message: 'Đã tạo yêu cầu đặt cọc giữ phòng thành công!',
      depositId,
      depositCode,
      qrInfo
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * POST /api/transactions/mock-confirm - Sandbox payment simulation
 */
router.post('/mock-confirm', async (req, res) => {
  try {
    const { depositId } = req.body;
    if (!depositId) {
      return res.status(400).json({ success: false, message: 'Thiếu mã đặt cọc.' });
    }

    await query(
      `UPDATE [dbo].[DATCOC]
       SET TrangThai = 'DA_THANH_TOAN', NgayCapNhat = GETDATE()
       WHERE MaDatCoc = @id`,
      { id: parseInt(depositId, 10) }
    );

    return res.json({
      success: true,
      message: 'Mô phỏng thanh toán thành công! Trạng thái đặt cọc đã chuyển sang "ĐÃ THANH TOÁN".'
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;

const express = require('express');
const { getPool, sql } = require('../config/db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

function isSimulatedDepositAllowed() {
  return process.env.NODE_ENV === 'test' && process.env.ALLOW_SIMULATED_DEPOSIT === 'true';
}

router.post('/deposit', authenticateToken, async (req, res) => {
  if (!isSimulatedDepositAllowed()) {
    return res.status(410).json({
      success: false,
      code: 'SIMULATED_DEPOSIT_DISABLED',
      message:
        'SafeStay không hỗ trợ đặt cọc online mô phỏng. Hãy xem phòng trực tiếp, dùng ưu đãi tháng đầu và đối chiếu xác nhận với chủ trọ khi ký thuê.',
    });
  }

  return res.status(501).json({
    success: false,
    message: 'Cổng thanh toán đặt cọc trực tuyến chưa được tích hợp.',
  });
});

/**
 * 2. POST /api/transactions/mock-confirm
 * Strictly disabled outside test flag so simulated records can never mark a room paid or rented.
 */
router.post('/mock-confirm', authenticateToken, async (req, res) => {
  if (!isSimulatedDepositAllowed()) {
    return res.status(410).json({
      success: false,
      code: 'MOCK_CONFIRM_DISABLED',
      message: 'Xác nhận thanh toán mô phỏng đã bị tắt trên hệ thống.',
    });
  }
  return res.status(403).json({
    success: false,
    message: 'Không dùng xác nhận mô phỏng làm căn cứ đã trả tiền hoặc đã thuê.',
  });
});

/**
 * 3. GET /api/transactions/my
 * Preserves read-only historical DATCOC records without claiming simulated entries are paid/rented.
 */
router.get('/my', authenticateToken, async (req, res) => {
  try {
    const pool = await getPool();
    const uid = req.user.userId;

    const result = await pool
      .request()
      .input('uid', sql.Int, uid)
      .query(`
        SELECT d.MaDatCoc, d.MaTin, d.MaNguoiThue, d.MaChutro, d.SoTienCoc, d.DieuKien,
               d.TrangThai, d.MaGiaoDich, d.NgayTao,
               t.TieuDe AS TenPhong, t.DiaChiChiTiet,
               uChu.HoTen AS TenChuTro, uThue.HoTen AS TenNguoiThue,
               (SELECT TOP 1 PhuongThuc FROM GIAODICH g WHERE g.MaDatCoc = d.MaDatCoc ORDER BY g.NgayTao DESC) AS PhuongThuc
        FROM DATCOC d
        JOIN TINDANG t ON d.MaTin = t.MaTin
        JOIN NGUOIDUNG uChu ON d.MaChutro = uChu.MaNguoiDung
        JOIN NGUOIDUNG uThue ON d.MaNguoiThue = uThue.MaNguoiDung
        WHERE d.MaNguoiThue = @uid OR d.MaChutro = @uid
        ORDER BY d.NgayTao DESC
      `);

    const deposits = result.recordset.map((row) => ({
      ...row,
      isHistoricalSimulated: row.PhuongThuc === 'SANDBOX_MOCK' || row.PhuongThuc === 'CHUYEN_KHOAN_QR',
      verifiedRentalProof: false,
    }));

    return res.json({ success: true, deposits });
  } catch (err) {
    console.error('[Get Transactions Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa tải được lịch sử giao dịch cũ.' });
  }
});

module.exports = router;

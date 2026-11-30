const express = require('express');
const router = express.Router();
const { query } = require('../config/db');

/**
 * GET /api/categories/all - Fetch all category dropdowns in one fast call
 */
router.get('/all', async (req, res) => {
  try {
    const unis = await query(`SELECT MaTruong, MaVietTat, TenTruong, CoSo, DiaChi, ViDo, KinhDo FROM [dbo].[TRUONGDAIHOC] WHERE TrangThaiHienThi = 1`);
    const areas = await query(`SELECT MaKhuVuc, TenKhuVuc, QuanHuyen, TinhThanh FROM [dbo].[KHUVUC] ORDER BY QuanHuyen, TenKhuVuc`);
    const roomTypes = await query(`SELECT MaLoaiPhong, TenLoaiPhong, MoTa FROM [dbo].[LOAIPHONG]`);
    const amenities = await query(`SELECT MaTienIch, TenTienIch, BieuTuong FROM [dbo].[TIENICH]`);

    return res.json({
      success: true,
      universities: unis.recordset,
      areas: areas.recordset,
      roomTypes: roomTypes.recordset,
      amenities: amenities.recordset
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;

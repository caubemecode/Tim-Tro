const express = require('express');
const router = express.Router();
const { query } = require('../config/db');
const { REGION_META } = require('../ai/vietnamUniversitiesData');

router.get('/all', async (req, res) => {
  try {
    const unis = await query(`
      SELECT
        MaTruong,
        MaVietTat,
        TenTruong,
        CoSo,
        DiaChi,
        ViDo,
        KinhDo,
        COALESCE(Mien, 'BAC') AS Mien,
        COALESCE(TinhThanh, N'Hà Nội') AS TinhThanh,
        COALESCE(LoaiTruong, 'DAN_SU') AS LoaiTruong,
        COALESCE(NoiTruBatBuoc, 0) AS NoiTruBatBuoc,
        GhiChuNoiTru
      FROM [dbo].[TRUONGDAIHOC]
      WHERE TrangThaiHienThi = 1
      ORDER BY
        CASE COALESCE(Mien, 'BAC') WHEN 'BAC' THEN 1 WHEN 'TRUNG' THEN 2 ELSE 3 END,
        COALESCE(NoiTruBatBuoc, 0) ASC,
        TinhThanh ASC,
        TenTruong ASC
    `);

    const areas = await query(`
      SELECT
        MaKhuVuc,
        TenKhuVuc,
        QuanHuyen,
        TinhThanh,
        COALESCE(Mien, 'BAC') AS Mien
      FROM [dbo].[KHUVUC]
      ORDER BY
        CASE COALESCE(Mien, 'BAC') WHEN 'BAC' THEN 1 WHEN 'TRUNG' THEN 2 ELSE 3 END,
        TinhThanh ASC,
        QuanHuyen ASC,
        TenKhuVuc ASC
    `);

    const roomTypes = await query(`SELECT MaLoaiPhong, TenLoaiPhong, MoTa FROM [dbo].[LOAIPHONG]`);
    const amenities = await query(`SELECT MaTienIch, TenTienIch, BieuTuong FROM [dbo].[TIENICH]`);

    return res.json({
      success: true,
      regions: Object.values(REGION_META),
      universities: unis.recordset,
      areas: areas.recordset,
      roomTypes: roomTypes.recordset,
      amenities: amenities.recordset,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;

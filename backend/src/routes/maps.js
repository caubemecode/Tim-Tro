const express = require('express');
const { getPool, sql } = require('../config/db');
const {
  calculateDistanceKm,
  formatStraightLineDistance,
  assessFloodRecordsNearby,
} = require('../utils/geoUtils');
const { publicListingSqlCondition } = require('../utils/listingVisibility');

const router = express.Router();

router.get('/map-data', async (req, res) => {
  try {
    const pool = await getPool();
    const { universityId, radiusKm = 5 } = req.query;

    const targetUniId = parseInt(universityId, 10) || 1;
    const uniRes = await pool
      .request()
      .input('id', sql.Int, targetUniId)
      .query('SELECT * FROM TRUONGDAIHOC WHERE MaTruong = @id');

    const university = uniRes.recordset[0] || {
      MaTruong: 1,
      TenTruong: 'Trường Đại học Công nghiệp Hà Nội',
      CoSo: 'Cơ sở 1',
      ViDo: 21.05374,
      KinhDo: 105.73511,
    };

    const floodRes = await pool.request().query(`
      SELECT MaDiemNgap, TenDiemNgap, ViDo, KinhDo, DoanDuong, MucDoNgap, MoTa, NguonDuLieu, XacMinhChinhThuc, NgayTao
      FROM KHUYENVUNGNGAP
      WHERE KichHoat = 1
      ORDER BY XacMinhChinhThuc DESC, NgayTao DESC
    `);
    const floodPoints = floodRes.recordset;

    if (university.NoiTruBatBuoc) {
      return res.json({
        success: true,
        university,
        boardingOnly: true,
        boardingNotice:
          university.GhiChuNoiTru ||
          `${university.TenTruong} thuộc khối Quân đội / Công an quy định học viên ở nội trú tập trung trong doanh trại, nên không có phòng trọ thuê ngoài.`,
        floodPoints,
        rooms: [],
      });
    }

    const roomsRes = await pool.request().query(`
      SELECT t.MaTin, t.TieuDe, t.GiaThue, t.DienTich, t.ViDo, t.KinhDo, t.DiaChiChiTiet,
             lp.TenLoaiPhong, kv.TenKhuVuc,
             (SELECT TOP 1 DuongDan FROM HINHANHTIN WHERE MaTin = t.MaTin ORDER BY LaAnhChinh DESC, ThuTu ASC) AS AnhChinh
      FROM TINDANG t
      LEFT JOIN LOAIPHONG lp ON t.MaLoaiPhong = lp.MaLoaiPhong
      LEFT JOIN KHUVUC kv ON t.MaKhuVuc = kv.MaKhuVuc
      WHERE ${publicListingSqlCondition('t')}
    `);

    const maxRad = parseFloat(radiusKm) || 5;
    const mappedRooms = [];

    for (const room of roomsRes.recordset) {
      const distKm = calculateDistanceKm(room.ViDo, room.KinhDo, university.ViDo, university.KinhDo);
      if (distKm !== null && distKm > maxRad) continue;

      const floodAssessment = assessFloodRecordsNearby(
        room.ViDo,
        room.KinhDo,
        university.ViDo,
        university.KinhDo,
        floodPoints
      );

      mappedRooms.push({
        ...room,
        thumbnail: room.AnhChinh || null,
        distanceKm: distKm,
        distanceLabel: formatStraightLineDistance(distKm, university.MaVietTat || university.TenTruong),
        floodAssessment,
      });
    }

    return res.json({
      success: true,
      university,
      floodPoints,
      rooms: mappedRooms,
    });
  } catch (err) {
    console.error('[Maps Data Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa tải được dữ liệu bản đồ.' });
  }
});

/**
 * 2. GET /api/maps/flood-points
 */
router.get('/flood-points', async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`
      SELECT MaDiemNgap, TenDiemNgap, ViDo, KinhDo, DoanDuong, MucDoNgap, MoTa, NguonDuLieu, XacMinhChinhThuc, NgayTao
      FROM KHUYENVUNGNGAP
      WHERE KichHoat = 1
      ORDER BY XacMinhChinhThuc DESC, NgayTao DESC
    `);
    return res.json({ success: true, floodPoints: result.recordset });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa tải được danh sách điểm ghi nhận ngập.' });
  }
});

module.exports = router;

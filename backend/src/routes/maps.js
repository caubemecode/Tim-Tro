const express = require('express');
const router = express.Router();
const { query } = require('../config/db');
const { calculateDistanceKm, estimateTravelTime, checkRouteFloodRisk } = require('../utils/geoUtils');

/**
 * GET /api/maps/config - Return map adapter status & API keys
 */
router.get('/config', (req, res) => {
  const hasGoogleMapsKey = Boolean(process.env.GOOGLE_MAPS_API_KEY && process.env.GOOGLE_MAPS_API_KEY.length > 10);
  res.json({
    provider: hasGoogleMapsKey ? 'google_maps' : 'leaflet_openstreetmap',
    apiKey: hasGoogleMapsKey ? process.env.GOOGLE_MAPS_API_KEY : null,
    defaultCenter: {
      lat: 21.05374,
      lng: 105.73511,
      name: 'Trường Đại học Công nghiệp Hà Nội (HaUI - Cơ sở 1 Nhổn)'
    }
  });
});

/**
 * GET /api/maps/map-data - Get all map entities around selected university
 */
router.get('/map-data', async (req, res) => {
  try {
    const { universityId = 1, radiusKm = 5 } = req.query;

    // 1. Target University
    const uniRes = await query(`SELECT * FROM [dbo].[TRUONGDAIHOC] WHERE MaTruong = @id`, { id: parseInt(universityId, 10) });
    const uni = uniRes.recordset[0] || {
      MaTruong: 1,
      TenTruong: 'Đại học Công nghiệp Hà Nội',
      CoSo: 'Cơ sở 1 (Nhổn)',
      ViDo: 21.05374,
      KinhDo: 105.73511
    };

    // 2. Approved Rooms
    const roomsRes = await query(
      `SELECT t.MaTin, t.TieuDe, t.DiaChiChiTiet, t.ViDo, t.KinhDo, t.GiaThue, t.DienTich,
              lp.TenLoaiPhong, nd.HoTen AS TenChuTro, ct.DaXacMinh AS ChuTroXacMinh
       FROM [dbo].[TINDANG] t
       INNER JOIN [dbo].[LOAIPHONG] lp ON t.MaLoaiPhong = lp.MaLoaiPhong
       INNER JOIN [dbo].[NGUOIDUNG] nd ON t.MaChutro = nd.MaNguoiDung
       LEFT JOIN [dbo].[CHUTRO] ct ON t.MaChutro = ct.MaNguoiDung
       WHERE t.TrangThai = 'DA_DUYET' AND t.PhongTrong = 1`
    );

    // Photos
    const photosRes = await query(`SELECT MaTin, DuongDan FROM [dbo].[HINHANHTIN] WHERE LaAnhChinh = 1`);
    const photoMap = {};
    photosRes.recordset.forEach(p => { photoMap[p.MaTin] = p.DuongDan; });

    // 3. Flood Points
    const floodRes = await query(`SELECT * FROM [dbo].[KHUYENVUNGNGAP] WHERE KichHoat = 1`);
    const floodPoints = floodRes.recordset;

    // Filter rooms by radius from university & attach flood warnings
    const maxRadius = parseFloat(radiusKm);
    const rooms = roomsRes.recordset
      .map(r => {
        const distance = calculateDistanceKm(r.ViDo, r.KinhDo, uni.ViDo, uni.KinhDo);
        const travel = estimateTravelTime(distance);
        const floodAssessment = checkRouteFloodRisk(r.ViDo, r.KinhDo, uni.ViDo, uni.KinhDo, floodPoints);

        return {
          ...r,
          thumbnail: photoMap[r.MaTin] || 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=600',
          distanceKm: distance,
          travelTime: travel,
          floodAssessment
        };
      })
      .filter(r => r.distanceKm <= maxRadius)
      .sort((a, b) => a.distanceKm - b.distanceKm);

    return res.json({
      success: true,
      university: uni,
      radiusKm: maxRadius,
      rooms,
      floodPoints
    });
  } catch (err) {
    console.error('Map data error:', err);
    return res.status(500).json({ success: false, message: 'Lỗi tải dữ liệu bản đồ: ' + err.message });
  }
});

/**
 * POST /api/maps/route-risk - Check flood risk between any custom room and destination
 */
router.post('/route-risk', async (req, res) => {
  try {
    const { roomLat, roomLng, destLat, destLng } = req.body;
    if (!roomLat || !roomLng || !destLat || !destLng) {
      return res.status(400).json({ success: false, message: 'Vui lòng cung cấp đầy đủ tọa độ điểm xuất phát và đích đến.' });
    }

    const floodRes = await query(`SELECT * FROM [dbo].[KHUYENVUNGNGAP] WHERE KichHoat = 1`);
    const floodPoints = floodRes.recordset;

    const distanceKm = calculateDistanceKm(roomLat, roomLng, destLat, destLng);
    const travel = estimateTravelTime(distanceKm);
    const analysis = checkRouteFloodRisk(roomLat, roomLng, destLat, destLng, floodPoints);

    return res.json({
      success: true,
      distanceKm,
      travelTime: travel,
      analysis
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;

const express = require('express');
const router = express.Router();
const { query } = require('../config/db');
const { optionalAuth, authenticateJWT } = require('../middleware/auth');
const { calculateDistanceKm, estimateTravelTime, checkRouteFloodRisk } = require('../utils/geoUtils');
const { calculateRentalCosts } = require('../utils/costCalculator');

/**
 * GET /api/rooms - Advanced room search & filtering
 */
router.get('/', optionalAuth, async (req, res) => {
  try {
    const {
      universityId,
      maxDistanceKm,
      minPrice,
      maxPrice,
      roomTypeId,
      areaId,
      occupants = 2,
      estimatedKwh = 120,
      estimatedM3 = 2.5,
      amenities, // comma-separated amenity IDs
      freeTime,
      petFriendly,
      noOwner,
      sortBy = 'newest',
      search
    } = req.query;

    // Base query for approved and available listings
    let sqlQuery = `
      SELECT 
        t.MaTin, t.TieuDe, t.MoTa, t.MaChutro, t.MaLoaiPhong, t.MaKhuVuc,
        t.DiaChiChiTiet, t.ViDo, t.KinhDo, t.DienTich, t.GiaThue, t.TienCoc,
        t.GiaDien, t.GiaNuoc, t.PhiDichVu, t.PhiGuiXe, t.ChiPhiKhac,
        t.SoNguoiToiDa, t.GioGiacTuDo, t.ChoNuoiThuCung, t.ChungChu, t.PhongTrong,
        t.LuotXem, t.LuotLuu, t.LuotLienHe, t.NgayTao,
        lp.TenLoaiPhong,
        kv.TenKhuVuc, kv.QuanHuyen,
        nd.HoTen AS TenChuTro, nd.AnhDaiDien AS AnhChuTro,
        ct.DaXacMinh AS ChuTroXacMinh, ct.DanhGiaTrungBinh AS ChuTroDanhGia, ct.TongSoDanhGia AS ChuTroSoDanhGia
      FROM [dbo].[TINDANG] t
      INNER JOIN [dbo].[LOAIPHONG] lp ON t.MaLoaiPhong = lp.MaLoaiPhong
      INNER JOIN [dbo].[KHUVUC] kv ON t.MaKhuVuc = kv.MaKhuVuc
      INNER JOIN [dbo].[NGUOIDUNG] nd ON t.MaChutro = nd.MaNguoiDung
      LEFT JOIN [dbo].[CHUTRO] ct ON t.MaChutro = ct.MaNguoiDung
      WHERE t.TrangThai = 'DA_DUYET' AND t.PhongTrong = 1
    `;

    const params = {};

    if (search) {
      sqlQuery += ` AND (t.TieuDe LIKE @search OR t.DiaChiChiTiet LIKE @search OR t.MoTa LIKE @search)`;
      params.search = `%${search}%`;
    }

    if (minPrice) {
      sqlQuery += ` AND t.GiaThue >= @minPrice`;
      params.minPrice = parseFloat(minPrice);
    }

    if (maxPrice) {
      sqlQuery += ` AND t.GiaThue <= @maxPrice`;
      params.maxPrice = parseFloat(maxPrice);
    }

    if (roomTypeId) {
      sqlQuery += ` AND t.MaLoaiPhong = @roomTypeId`;
      params.roomTypeId = parseInt(roomTypeId, 10);
    }

    if (areaId) {
      sqlQuery += ` AND t.MaKhuVuc = @areaId`;
      params.areaId = parseInt(areaId, 10);
    }

    if (freeTime === 'true' || freeTime === '1') {
      sqlQuery += ` AND t.GioGiacTuDo = 1`;
    }

    if (petFriendly === 'true' || petFriendly === '1') {
      sqlQuery += ` AND t.ChoNuoiThuCung = 1`;
    }

    if (noOwner === 'true' || noOwner === '1') {
      sqlQuery += ` AND t.ChungChu = 0`;
    }

    // Amenities filtering
    if (amenities) {
      const amenityIds = amenities.split(',').map(id => parseInt(id.trim(), 10)).filter(id => !isNaN(id));
      if (amenityIds.length > 0) {
        for (let i = 0; i < amenityIds.length; i++) {
          sqlQuery += ` AND EXISTS (SELECT 1 FROM [dbo].[TINDANG_TIENICH] ti WHERE ti.MaTin = t.MaTin AND ti.MaTienIch = @am_${i})`;
          params[`am_${i}`] = amenityIds[i];
        }
      }
    }

    // Default DB ordering
    sqlQuery += ` ORDER BY t.NgayTao DESC`;

    const result = await query(sqlQuery, params);
    let rooms = result.recordset;

    // Get all photos & amenities in batches for found rooms
    if (rooms.length > 0) {
      const roomIds = rooms.map(r => r.MaTin);

      // Photos
      const photosRes = await query(
        `SELECT MaTin, DuongDan, LaAnhChinh FROM [dbo].[HINHANHTIN] WHERE MaTin IN (${roomIds.join(',')}) ORDER BY ThuTu ASC`
      );
      const photoMap = {};
      photosRes.recordset.forEach(p => {
        if (!photoMap[p.MaTin]) photoMap[p.MaTin] = [];
        photoMap[p.MaTin].push(p.DuongDan);
      });

      // Amenities
      const amenitiesRes = await query(
        `SELECT ti.MaTin, t.MaTienIch, t.TenTienIch, t.BieuTuong 
         FROM [dbo].[TINDANG_TIENICH] ti
         INNER JOIN [dbo].[TIENICH] t ON ti.MaTienIch = t.MaTienIch
         WHERE ti.MaTin IN (${roomIds.join(',')})`
      );
      const amenityMap = {};
      amenitiesRes.recordset.forEach(a => {
        if (!amenityMap[a.MaTin]) amenityMap[a.MaTin] = [];
        amenityMap[a.MaTin].push({ id: a.MaTienIch, name: a.TenTienIch, icon: a.BieuTuong });
      });

      // Flood points list to evaluate route flood risk
      const floodPointsRes = await query(`SELECT MaDiemNgap, TenDiemNgap, ViDo, KinhDo, DoanDuong, MucDoNgap FROM [dbo].[KHUYENVUNGNGAP] WHERE KichHoat = 1`);
      const floodPoints = floodPointsRes.recordset;

      // University coordinate if specified (defaults to HaUI CS1)
      let targetUni = null;
      if (universityId) {
        const uniRes = await query(`SELECT MaTruong, TenTruong, CoSo, ViDo, KinhDo FROM [dbo].[TRUONGDAIHOC] WHERE MaTruong = @uniId`, { uniId: parseInt(universityId, 10) });
        if (uniRes.recordset.length > 0) targetUni = uniRes.recordset[0];
      }
      if (!targetUni) {
        // Default to HaUI Cơ sở 1 (Nhổn)
        targetUni = { MaTruong: 1, TenTruong: 'Đại học Công nghiệp Hà Nội', CoSo: 'Cơ sở 1 (Nhổn)', ViDo: 21.05374, KinhDo: 105.73511 };
      }

      // Format & calculate costs, distance, travel time, and flood warnings
      rooms = rooms.map(room => {
        const distanceKm = calculateDistanceKm(room.ViDo, room.KinhDo, targetUni.ViDo, targetUni.KinhDo);
        const travel = estimateTravelTime(distanceKm);
        const costEstimate = calculateRentalCosts(room, occupants, estimatedKwh, estimatedM3);
        const floodAnalysis = checkRouteFloodRisk(room.ViDo, room.KinhDo, targetUni.ViDo, targetUni.KinhDo, floodPoints);

        return {
          ...room,
          images: photoMap[room.MaTin] || ['https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=600'],
          thumbnail: (photoMap[room.MaTin] && photoMap[room.MaTin][0]) || 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=600',
          amenities: amenityMap[room.MaTin] || [],
          distanceToTargetUniversity: {
            university: `${targetUni.TenTruong} - ${targetUni.CoSo}`,
            distanceKm,
            ...travel
          },
          costCalculation: costEstimate,
          routeFloodAssessment: floodAnalysis
        };
      });

      // Filter by max distance if requested
      if (maxDistanceKm) {
        const maxDist = parseFloat(maxDistanceKm);
        rooms = rooms.filter(r => r.distanceToTargetUniversity.distanceKm <= maxDist);
      }

      // In-memory Sorting
      if (sortBy === 'price_asc') {
        rooms.sort((a, b) => a.GiaThue - b.GiaThue);
      } else if (sortBy === 'price_desc') {
        rooms.sort((a, b) => b.GiaThue - a.GiaThue);
      } else if (sortBy === 'distance') {
        rooms.sort((a, b) => a.distanceToTargetUniversity.distanceKm - b.distanceToTargetUniversity.distanceKm);
      } else if (sortBy === 'views') {
        rooms.sort((a, b) => b.LuotXem - a.LuotXem);
      } else if (sortBy === 'rating') {
        rooms.sort((a, b) => (b.ChuTroDanhGia || 0) - (a.ChuTroDanhGia || 0));
      }
    }

    return res.json({
      success: true,
      total: rooms.length,
      data: rooms
    });
  } catch (err) {
    console.error('Search rooms error:', err);
    return res.status(500).json({ success: false, message: 'Lỗi khi tìm kiếm phòng trọ: ' + err.message });
  }
});

/**
 * GET /api/rooms/compare - Compare 2 to 4 rooms
 */
router.get('/compare', async (req, res) => {
  try {
    const { ids, occupants = 2, universityId = 1 } = req.query;
    if (!ids) {
      return res.status(400).json({ success: false, message: 'Vui lòng cung cấp danh sách mã phòng cần so sánh (ids=1,2,3).' });
    }

    const roomIds = ids.split(',').map(id => parseInt(id.trim(), 10)).filter(id => !isNaN(id));
    if (roomIds.length < 2 || roomIds.length > 4) {
      return res.status(400).json({ success: false, message: 'Hệ thống hỗ trợ so sánh cùng lúc từ 2 đến tối đa 4 phòng trọ.' });
    }

    // Get rooms
    const result = await query(
      `SELECT t.*, lp.TenLoaiPhong, kv.TenKhuVuc, nd.HoTen AS TenChuTro, nd.SoDienThoai AS SdtChuTro,
              ct.DaXacMinh AS ChuTroXacMinh, ct.DanhGiaTrungBinh AS ChuTroDanhGia
       FROM [dbo].[TINDANG] t
       INNER JOIN [dbo].[LOAIPHONG] lp ON t.MaLoaiPhong = lp.MaLoaiPhong
       INNER JOIN [dbo].[KHUVUC] kv ON t.MaKhuVuc = kv.MaKhuVuc
       INNER JOIN [dbo].[NGUOIDUNG] nd ON t.MaChutro = nd.MaNguoiDung
       LEFT JOIN [dbo].[CHUTRO] ct ON t.MaChutro = ct.MaNguoiDung
       WHERE t.MaTin IN (${roomIds.join(',')})`
    );

    const rooms = result.recordset;
    if (rooms.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy thông tin phòng trọ trong CSDL.' });
    }

    // University
    let uniRes = await query(`SELECT MaTruong, TenTruong, CoSo, ViDo, KinhDo FROM [dbo].[TRUONGDAIHOC] WHERE MaTruong = @id`, { id: parseInt(universityId, 10) });
    const uni = uniRes.recordset[0] || { TenTruong: 'ĐH Công nghiệp Hà Nội', CoSo: 'Cơ sở 1 (Nhổn)', ViDo: 21.05374, KinhDo: 105.73511 };

    // Flood points
    const floodRes = await query(`SELECT * FROM [dbo].[KHUYENVUNGNGAP] WHERE KichHoat = 1`);
    const floodPoints = floodRes.recordset;

    // Photos & Amenities
    const photosRes = await query(`SELECT MaTin, DuongDan FROM [dbo].[HINHANHTIN] WHERE MaTin IN (${roomIds.join(',')})`);
    const photoMap = {};
    photosRes.recordset.forEach(p => {
      if (!photoMap[p.MaTin]) photoMap[p.MaTin] = [];
      photoMap[p.MaTin].push(p.DuongDan);
    });

    const amenitiesRes = await query(
      `SELECT ti.MaTin, t.TenTienIch 
       FROM [dbo].[TINDANG_TIENICH] ti 
       INNER JOIN [dbo].[TIENICH] t ON ti.MaTienIch = t.MaTienIch
       WHERE ti.MaTin IN (${roomIds.join(',')})`
    );
    const amenityMap = {};
    amenitiesRes.recordset.forEach(a => {
      if (!amenityMap[a.MaTin]) amenityMap[a.MaTin] = [];
      amenityMap[a.MaTin].push(a.TenTienIch);
    });

    const comparedRooms = rooms.map(room => {
      const distance = calculateDistanceKm(room.ViDo, room.KinhDo, uni.ViDo, uni.KinhDo);
      const travel = estimateTravelTime(distance);
      const cost = calculateRentalCosts(room, occupants);
      const flood = checkRouteFloodRisk(room.ViDo, room.KinhDo, uni.ViDo, uni.KinhDo, floodPoints);

      // Objective algorithmic Pros & Cons
      const pros = [];
      const cons = [];

      if (room.GiaThue <= 2000000) pros.push('Giá thuê rẻ, tối ưu cho sinh viên tiết kiệm');
      if (distance <= 1.0) pros.push(`Rất gần ${uni.CoSo} (${distance} km, đi bộ được)`);
      if (room.DienTich >= 25) pros.push(`Diện tích rộng rãi (${room.DienTich} m²)`);
      if (room.ChuTroXacMinh) pros.push('Chủ trọ đã xác minh CCCD chính chủ');
      if (flood.riskLevel === 'AN_TOAN') pros.push('Đường đi học không gặp điểm ngập sâu');

      if (room.GiaThue >= 3500000) cons.push('Giá thuê ở phân khúc cao so với mặt bằng');
      if (distance > 2.5) cons.push(`Khá xa trường (${distance} km, cần đi xe máy hoặc bus)`);
      if (flood.riskLevel === 'NGUY_CO_CAO') cons.push('Tuyến đường có cảnh báo ngập sâu khi mưa to');
      if (room.ChungChu) cons.push('Ở chung chủ nhà, có thể bị giới hạn giờ giấc');

      return {
        ...room,
        thumbnail: (photoMap[room.MaTin] && photoMap[room.MaTin][0]) || 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=600',
        amenities: amenityMap[room.MaTin] || [],
        distanceKm: distance,
        travelTime: travel,
        costEstimate: cost,
        floodAssessment: flood,
        pros,
        cons
      };
    });

    return res.json({
      success: true,
      targetUniversity: `${uni.TenTruong} - ${uni.CoSo}`,
      rooms: comparedRooms
    });
  } catch (err) {
    console.error('Compare rooms error:', err);
    return res.status(500).json({ success: false, message: 'Lỗi so sánh phòng trọ: ' + err.message });
  }
});

/**
 * GET /api/rooms/:id - Detailed room view
 */
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const roomId = parseInt(req.params.id, 10);
    if (isNaN(roomId)) {
      return res.status(400).json({ success: false, message: 'Mã phòng trọ không hợp lệ.' });
    }

    // Increment view count
    await query(`UPDATE [dbo].[TINDANG] SET LuotXem = LuotXem + 1 WHERE MaTin = @id`, { id: roomId });

    // Fetch room
    const roomResult = await query(
      `SELECT t.*, lp.TenLoaiPhong, kv.TenKhuVuc, kv.QuanHuyen,
              nd.HoTen AS TenChuTro, nd.SoDienThoai AS SdtChuTro, nd.AnhDaiDien AS AnhChuTro,
              ct.DaXacMinh AS ChuTroXacMinh, ct.DanhGiaTrungBinh AS ChuTroDanhGia, ct.TongSoDanhGia AS ChuTroSoDanhGia
       FROM [dbo].[TINDANG] t
       INNER JOIN [dbo].[LOAIPHONG] lp ON t.MaLoaiPhong = lp.MaLoaiPhong
       INNER JOIN [dbo].[KHUVUC] kv ON t.MaKhuVuc = kv.MaKhuVuc
       INNER JOIN [dbo].[NGUOIDUNG] nd ON t.MaChutro = nd.MaNguoiDung
       LEFT JOIN [dbo].[CHUTRO] ct ON t.MaChutro = ct.MaNguoiDung
       WHERE t.MaTin = @id`,
      { id: roomId }
    );

    if (roomResult.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy phòng trọ này trong hệ thống.' });
    }

    const room = roomResult.recordset[0];

    // Images
    const imagesRes = await query(`SELECT DuongDan, LaAnhChinh FROM [dbo].[HINHANHTIN] WHERE MaTin = @id ORDER BY ThuTu ASC`, { id: roomId });
    const images = imagesRes.recordset.map(i => i.DuongDan);

    // Amenities
    const amenitiesRes = await query(
      `SELECT t.MaTienIch, t.TenTienIch, t.BieuTuong 
       FROM [dbo].[TINDANG_TIENICH] ti
       INNER JOIN [dbo].[TIENICH] t ON ti.MaTienIch = t.MaTienIch
       WHERE ti.MaTin = @id`,
      { id: roomId }
    );

    // Reviews
    const reviewsRes = await query(
      `SELECT d.MaDanhGia, d.DiemDanhGia, d.NhanXet, d.AnhMinhChung, d.PhanHoiChutro, d.NgayTao,
              nd.HoTen AS TenNguoiDanhGia, nd.AnhDaiDien AS AnhNguoiDanhGia
       FROM [dbo].[DANHGIA] d
       INNER JOIN [dbo].[NGUOIDUNG] nd ON d.MaNguoiDung = nd.MaNguoiDung
       WHERE d.MaTin = @id
       ORDER BY d.NgayTao DESC`,
      { id: roomId }
    );

    // Check if user has favorited this room
    let isFavorite = false;
    if (req.user) {
      const favRes = await query(`SELECT 1 FROM [dbo].[PHONGYEUTHICH] WHERE MaNguoiDung = @userId AND MaTin = @roomId`, {
        userId: req.user.MaNguoiDung,
        roomId
      });
      isFavorite = favRes.recordset.length > 0;
    }

    // Distance to nearby universities (HaUI CS1, CS2, TMU)
    const unisRes = await query(`SELECT MaTruong, TenTruong, CoSo, ViDo, KinhDo FROM [dbo].[TRUONGDAIHOC] WHERE TrangThaiHienThi = 1`);
    const nearbyUniversities = unisRes.recordset.map(u => {
      const dist = calculateDistanceKm(room.ViDo, room.KinhDo, u.ViDo, u.KinhDo);
      return {
        id: u.MaTruong,
        name: `${u.TenTruong} (${u.CoSo})`,
        distanceKm: dist,
        travelTime: estimateTravelTime(dist)
      };
    }).sort((a, b) => a.distanceKm - b.distanceKm);

    // Cost estimation
    const costCalculation = calculateRentalCosts(room, 2);

    return res.json({
      success: true,
      room: {
        ...room,
        images: images.length > 0 ? images : ['https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800'],
        amenities: amenitiesRes.recordset,
        reviews: reviewsRes.recordset,
        isFavorite,
        nearbyUniversities,
        costCalculation
      }
    });
  } catch (err) {
    console.error('Room details error:', err);
    return res.status(500).json({ success: false, message: 'Lỗi lấy chi tiết phòng: ' + err.message });
  }
});

/**
 * POST /api/rooms/:id/favorite - Toggle favorite
 */
router.post('/:id/favorite', authenticateJWT, async (req, res) => {
  try {
    const roomId = parseInt(req.params.id, 10);
    const userId = req.user.MaNguoiDung;

    const existing = await query(
      `SELECT 1 FROM [dbo].[PHONGYEUTHICH] WHERE MaNguoiDung = @userId AND MaTin = @roomId`,
      { userId, roomId }
    );

    if (existing.recordset.length > 0) {
      // Remove
      await query(`DELETE FROM [dbo].[PHONGYEUTHICH] WHERE MaNguoiDung = @userId AND MaTin = @roomId`, { userId, roomId });
      await query(`UPDATE [dbo].[TINDANG] SET LuotLuu = CASE WHEN LuotLuu > 0 THEN LuotLuu - 1 ELSE 0 END WHERE MaTin = @roomId`, { roomId });
      return res.json({ success: true, isFavorite: false, message: 'Đã xóa phòng khỏi danh sách yêu thích.' });
    } else {
      // Add
      await query(`INSERT INTO [dbo].[PHONGYEUTHICH] (MaNguoiDung, MaTin) VALUES (@userId, @roomId)`, { userId, roomId });
      await query(`UPDATE [dbo].[TINDANG] SET LuotLuu = LuotLuu + 1 WHERE MaTin = @roomId`, { roomId });
      return res.json({ success: true, isFavorite: true, message: 'Đã lưu phòng vào danh sách yêu thích.' });
    }
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * GET /api/rooms/favorites/my - List user's favorite rooms
 */
router.get('/favorites/my', authenticateJWT, async (req, res) => {
  try {
    const userId = req.user.MaNguoiDung;
    const result = await query(
      `SELECT t.*, lp.TenLoaiPhong, kv.TenKhuVuc, p.NgayLuu
       FROM [dbo].[PHONGYEUTHICH] p
       INNER JOIN [dbo].[TINDANG] t ON p.MaTin = t.MaTin
       INNER JOIN [dbo].[LOAIPHONG] lp ON t.MaLoaiPhong = lp.MaLoaiPhong
       INNER JOIN [dbo].[KHUVUC] kv ON t.MaKhuVuc = kv.MaKhuVuc
       WHERE p.MaNguoiDung = @userId
       ORDER BY p.NgayLuu DESC`,
      { userId }
    );

    return res.json({ success: true, favorites: result.recordset });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;

const express = require('express');
const { getPool, sql } = require('../config/db');
const { authenticateToken, optionalAuth } = require('../middleware/auth');
const {
  calculateDistanceKm,
  formatStraightLineDistance,
  assessFloodRecordsNearby,
} = require('../utils/geoUtils');
const { calculateMonthlyCost } = require('../utils/costCalculator');
const {
  publicListingSqlCondition,
  isListingPubliclyAvailable,
  canViewListing,
  getListingAvailabilityStatus,
} = require('../utils/listingVisibility');
const { getActiveVouchersByRoomIds } = require('../services/voucherService');

const router = express.Router();

router.get('/', optionalAuth, async (req, res) => {
  try {
    const pool = await getPool();
    const {
      keyword,
      region,
      province,
      areaId,
      roomTypeId,
      minPrice,
      maxPrice,
      minArea,
      maxArea,
      universityId,
      maxDistanceKm,
      amenities,
      freeTime,
      petFriendly,
      notSharedOwner,
      hasVoucher,
      sortBy = 'newest',
      page = 1,
      limit = 20,
    } = req.query;

    if (minPrice && maxPrice && parseFloat(minPrice) > parseFloat(maxPrice)) {
      return res.status(400).json({
        success: false,
        message: 'Khoảng giá chưa hợp lệ: mức giá tối thiểu đang lớn hơn mức giá tối đa.',
      });
    }

    let targetUniversity = null;
    if (universityId && universityId !== 'all') {
      const uniRes = await pool
        .request()
        .input('uniId', sql.Int, parseInt(universityId, 10))
        .query('SELECT * FROM TRUONGDAIHOC WHERE MaTruong = @uniId');
      targetUniversity = uniRes.recordset[0] || null;

      if (targetUniversity && targetUniversity.NoiTruBatBuoc) {
        const boardingNotice =
          targetUniversity.GhiChuNoiTru ||
          `${targetUniversity.TenTruong} thuộc khối Quân đội / Công an quy định học viên ở nội trú tập trung 100% trong doanh trại, nên không có phòng trọ thuê bên ngoài.`;
        return res.json({
          success: true,
          total: 0,
          page: 1,
          limit: parseInt(limit, 10) || 20,
          data: [],
          targetUniversity,
          boardingOnly: true,
          boardingNotice,
        });
      }
    }

    const request = pool.request();
    let whereClause = `WHERE ${publicListingSqlCondition('t')}`;

    if (keyword && String(keyword).trim()) {
      whereClause += ` AND (t.TieuDe LIKE @keyword OR t.DiaChiChiTiet LIKE @keyword OR kv.TenKhuVuc LIKE @keyword OR kv.QuanHuyen LIKE @keyword OR kv.TinhThanh LIKE @keyword)`;
      request.input('keyword', sql.NVarChar, `%${String(keyword).trim()}%`);
    }
    if (region && ['BAC', 'TRUNG', 'NAM'].includes(String(region).toUpperCase())) {
      whereClause += ` AND COALESCE(kv.Mien, 'BAC') = @region`;
      request.input('region', sql.VarChar, String(region).toUpperCase());
    }
    if (province && String(province).trim()) {
      whereClause += ` AND kv.TinhThanh = @province`;
      request.input('province', sql.NVarChar, String(province).trim());
    }
    if (areaId) {
      whereClause += ` AND t.MaKhuVuc = @areaId`;
      request.input('areaId', sql.Int, parseInt(areaId, 10));
    }
    if (roomTypeId) {
      whereClause += ` AND t.MaLoaiPhong = @roomTypeId`;
      request.input('roomTypeId', sql.Int, parseInt(roomTypeId, 10));
    }
    if (minPrice) {
      whereClause += ` AND t.GiaThue >= @minPrice`;
      request.input('minPrice', sql.Decimal(12, 2), parseFloat(minPrice));
    }
    if (maxPrice) {
      whereClause += ` AND t.GiaThue <= @maxPrice`;
      request.input('maxPrice', sql.Decimal(12, 2), parseFloat(maxPrice));
    }
    if (minArea) {
      whereClause += ` AND t.DienTich >= @minArea`;
      request.input('minArea', sql.Decimal(6, 2), parseFloat(minArea));
    }
    if (maxArea) {
      whereClause += ` AND t.DienTich <= @maxArea`;
      request.input('maxArea', sql.Decimal(6, 2), parseFloat(maxArea));
    }
    if (freeTime === 'true' || freeTime === '1') {
      whereClause += ` AND t.GioGiacTuDo = 1`;
    }
    if (petFriendly === 'true' || petFriendly === '1') {
      whereClause += ` AND t.ChoNuoiThuCung = 1`;
    }
    if (notSharedOwner === 'true' || notSharedOwner === '1') {
      whereClause += ` AND t.ChungChu = 0`;
    }

    let amenityFilterIds = [];
    if (amenities) {
      amenityFilterIds = String(amenities)
        .split(',')
        .map((id) => parseInt(id, 10))
        .filter((n) => !Number.isNaN(n));
    }

    const queryStr = `
      SELECT t.*,
             lp.TenLoaiPhong,
             kv.TenKhuVuc, kv.QuanHuyen, kv.TinhThanh, COALESCE(kv.Mien, 'BAC') AS Mien,
             u.HoTen AS TenChuTro, u.SoDienThoai AS SdtChuTro,
             ct.DaXacMinh AS ChuTroXacMinh, ct.DanhGiaTrungBinh, ct.TongSoDanhGia,
             (SELECT TOP 1 DuongDan FROM HINHANHTIN WHERE MaTin = t.MaTin ORDER BY LaAnhChinh DESC, ThuTu ASC) AS AnhChinh
      FROM TINDANG t
      LEFT JOIN LOAIPHONG lp ON t.MaLoaiPhong = lp.MaLoaiPhong
      LEFT JOIN KHUVUC kv ON t.MaKhuVuc = kv.MaKhuVuc
      LEFT JOIN NGUOIDUNG u ON t.MaChutro = u.MaNguoiDung
      LEFT JOIN CHUTRO ct ON t.MaChutro = ct.MaNguoiDung
      ${whereClause}
    `;

    const result = await request.query(queryStr);
    let rooms = result.recordset;

    const allAmenitiesRes = await pool.request().query(`
      SELECT tt.MaTin, ti.MaTienIch, ti.TenTienIch, ti.BieuTuong
      FROM TINDANG_TIENICH tt
      JOIN TIENICH ti ON tt.MaTienIch = ti.MaTienIch
    `);
    const amenityMap = {};
    for (const row of allAmenitiesRes.recordset) {
      if (!amenityMap[row.MaTin]) amenityMap[row.MaTin] = [];
      amenityMap[row.MaTin].push(row);
    }

    const floodRes = await pool.request().query('SELECT * FROM KHUYENVUNGNGAP WHERE KichHoat = 1');
    const floodPoints = floodRes.recordset;

    // Fetch active first-month vouchers for all matching rooms in one batch
    const roomMap = {};
    rooms.forEach((r) => {
      roomMap[r.MaTin] = r;
    });
    const vouchersByRoom = await getActiveVouchersByRoomIds(pool, roomMap);

    // Fetch saved favorite IDs if user is authenticated
    const favSet = new Set();
    if (req.user) {
      const favRes = await pool
        .request()
        .input('uid', sql.Int, req.user.userId)
        .query('SELECT MaTin FROM PHONGYEUTHICH WHERE MaNguoiDung = @uid');
      favRes.recordset.forEach((f) => favSet.add(f.MaTin));
    }

    rooms = rooms.map((room) => {
      const roomAmenities = amenityMap[room.MaTin] || [];
      const roomVouchers = vouchersByRoom[room.MaTin] || [];
      const bestVoucher = roomVouchers[0] || null;

      let distanceInfo = null;
      if (targetUniversity) {
        const distKm = calculateDistanceKm(room.ViDo, room.KinhDo, targetUniversity.ViDo, targetUniversity.KinhDo);
        distanceInfo = {
          universityId: targetUniversity.MaTruong,
          universityCode: targetUniversity.MaVietTat,
          universityName: `${targetUniversity.TenTruong} (${targetUniversity.CoSo})`,
          distanceKm: distKm,
          distanceLabel: formatStraightLineDistance(distKm, targetUniversity.MaVietTat || targetUniversity.TenTruong),
        };
      }

      const floodAssessment = assessFloodRecordsNearby(
        room.ViDo,
        room.KinhDo,
        targetUniversity?.ViDo,
        targetUniversity?.KinhDo,
        floodPoints
      );

      const costCalculation = calculateMonthlyCost(room, {
        occupantCount: 1,
        vehicleCount: 1,
        voucher: bestVoucher
          ? {
              LoaiGiam: bestVoucher.loaiGiam,
              GiaTriGiam: bestVoucher.giaTriGiam,
              GiamToiDa: bestVoucher.giamToiDa,
            }
          : null,
      });

      return {
        ...room,
        thumbnail: room.AnhChinh || null, // Never substitute fake Unsplash images!
        amenities: roomAmenities,
        distanceToTargetUniversity: distanceInfo,
        floodAssessment,
        costCalculation,
        activeVouchers: roomVouchers,
        bestVoucher,
        isSaved: favSet.has(room.MaTin),
      };
    });

    if (amenityFilterIds.length > 0) {
      rooms = rooms.filter((r) => {
        const roomAmIds = r.amenities.map((a) => a.MaTienIch);
        return amenityFilterIds.every((reqId) => roomAmIds.includes(reqId));
      });
    }

    if (hasVoucher === '1' || hasVoucher === 'true') {
      rooms = rooms.filter((r) => Boolean(r.bestVoucher));
    }

    if (targetUniversity) {
      const maxD = maxDistanceKm ? parseFloat(maxDistanceKm) : 25;
      if (Number.isFinite(maxD) && maxD > 0) {
        rooms = rooms.filter((r) => {
          const d = r.distanceToTargetUniversity?.distanceKm;
          if (d !== null && d !== undefined) return d <= maxD;
          return !maxDistanceKm && r.TinhThanh === targetUniversity.TinhThanh;
        });
      }
    }

    if (sortBy === 'price_asc') {
      rooms.sort((a, b) => a.GiaThue - b.GiaThue);
    } else if (sortBy === 'price_desc') {
      rooms.sort((a, b) => b.GiaThue - a.GiaThue);
    } else if (sortBy === 'distance' && targetUniversity) {
      rooms.sort(
        (a, b) =>
          (a.distanceToTargetUniversity?.distanceKm ?? 999) -
          (b.distanceToTargetUniversity?.distanceKm ?? 999)
      );
    } else if (sortBy === 'views') {
      rooms.sort((a, b) => (b.LuotXem || 0) - (a.LuotXem || 0));
    } else if (sortBy === 'rating') {
      rooms.sort((a, b) => (b.DanhGiaTrungBinh || 0) - (a.DanhGiaTrungBinh || 0));
    } else {
      rooms.sort((a, b) => new Date(b.NgayTao) - new Date(a.NgayTao));
    }

    const total = rooms.length;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 20));
    const paginatedRooms = rooms.slice((pageNum - 1) * limitNum, pageNum * limitNum);

    return res.json({
      success: true,
      total,
      page: pageNum,
      limit: limitNum,
      data: paginatedRooms,
      targetUniversity,
      boardingOnly: false,
    });
  } catch (err) {
    console.error('[Rooms List Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa tải được danh sách phòng trọ. Vui lòng thử lại.' });
  }
});

/**
 * 2. GET /api/rooms/favorites/my
 * Placed BEFORE /:id to prevent any route shadowing.
 */
router.get('/favorites/my', authenticateToken, async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool
      .request()
      .input('uid', sql.Int, req.user.userId)
      .query(`
        SELECT t.*, lp.TenLoaiPhong, kv.TenKhuVuc,
               (SELECT TOP 1 DuongDan FROM HINHANHTIN WHERE MaTin = t.MaTin ORDER BY LaAnhChinh DESC, ThuTu ASC) AS AnhChinh
        FROM PHONGYEUTHICH tl
        JOIN TINDANG t ON tl.MaTin = t.MaTin
        LEFT JOIN LOAIPHONG lp ON t.MaLoaiPhong = lp.MaLoaiPhong
        LEFT JOIN KHUVUC kv ON t.MaKhuVuc = kv.MaKhuVuc
        WHERE tl.MaNguoiDung = @uid
        ORDER BY tl.NgayLuu DESC
      `);

    const rooms = result.recordset.map((r) => ({
      ...r,
      thumbnail: r.AnhChinh || null,
      availabilityStatus: getListingAvailabilityStatus(r),
      isPubliclyAvailable: isListingPubliclyAvailable(r),
    }));

    return res.json({ success: true, rooms });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa tải được danh sách phòng đã lưu.' });
  }
});

/**
 * 3. GET /api/rooms/compare?ids=1,2&universityId=1&occupantCount=2&vehicleCount=1&estimatedKwh=100&estimatedM3=2.5
 * Strictly enforces public visibility! Keeps valid IDs and reports unavailableIds cleanly.
 */
router.get('/compare', optionalAuth, async (req, res) => {
  try {
    const rawIds = String(req.query.ids || '').trim();
    const { universityId = 1, occupantCount, vehicleCount, estimatedKwh, estimatedM3 } = req.query;

    if (!rawIds) {
      return res.json({
        success: true,
        targetUniversity: null,
        rooms: [],
        unavailableIds: [],
        message: 'Chưa chọn phòng để so sánh.',
      });
    }

    const idList = [...new Set(rawIds.split(',').map((i) => parseInt(i.trim(), 10)).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 4);
    if (idList.length === 0) {
      return res.json({
        success: true,
        targetUniversity: null,
        rooms: [],
        unavailableIds: [],
      });
    }

    const pool = await getPool();
    const uniRes = await pool
      .request()
      .input('uniId', sql.Int, parseInt(universityId, 10) || 1)
      .query('SELECT * FROM TRUONGDAIHOC WHERE MaTruong = @uniId');
    const targetUni = uniRes.recordset[0] || {
      MaTruong: 1,
      MaVietTat: 'HaUI_CS1',
      TenTruong: 'Trường Đại học Công nghiệp Hà Nội',
      CoSo: 'Cơ sở 1',
      ViDo: 21.05374,
      KinhDo: 105.73511,
    };

    const floodRes = await pool.request().query('SELECT * FROM KHUYENVUNGNGAP WHERE KichHoat = 1');
    const floodPoints = floodRes.recordset;

    const reqRooms = pool.request();
    const placeholders = idList.map((id, idx) => {
      reqRooms.input(`id${idx}`, sql.Int, id);
      return `@id${idx}`;
    });

    const roomsRes = await reqRooms.query(`
      SELECT t.*, lp.TenLoaiPhong, kv.TenKhuVuc,
             u.HoTen AS TenChuTro, ct.DaXacMinh AS ChuTroXacMinh, ct.DanhGiaTrungBinh,
             (SELECT TOP 1 DuongDan FROM HINHANHTIN WHERE MaTin = t.MaTin ORDER BY LaAnhChinh DESC, ThuTu ASC) AS AnhChinh
      FROM TINDANG t
      LEFT JOIN LOAIPHONG lp ON t.MaLoaiPhong = lp.MaLoaiPhong
      LEFT JOIN KHUVUC kv ON t.MaKhuVuc = kv.MaKhuVuc
      LEFT JOIN NGUOIDUNG u ON t.MaChutro = u.MaNguoiDung
      LEFT JOIN CHUTRO ct ON t.MaChutro = ct.MaNguoiDung
      WHERE t.MaTin IN (${placeholders.join(',')})
    `);

    const visibleRooms = [];
    const unavailableIds = [];
    const byId = {};
    roomsRes.recordset.forEach((r) => {
      byId[r.MaTin] = r;
    });

    for (const id of idList) {
      const r = byId[id];
      if (!r || !isListingPubliclyAvailable(r)) {
        unavailableIds.push({
          maTin: id,
          reason: !r ? 'Tin không tồn tại' : getListingAvailabilityStatus(r).label,
        });
      } else {
        visibleRooms.push(r);
      }
    }

    const roomMap = {};
    visibleRooms.forEach((r) => {
      roomMap[r.MaTin] = r;
    });
    const vouchersByRoom = await getActiveVouchersByRoomIds(pool, roomMap);

    const compared = [];
    for (const room of visibleRooms) {
      const amRes = await pool
        .request()
        .input('maTin', sql.Int, room.MaTin)
        .query(`
          SELECT ti.MaTienIch, ti.TenTienIch
          FROM TINDANG_TIENICH tt JOIN TIENICH ti ON tt.MaTienIch = ti.MaTienIch
          WHERE tt.MaTin = @maTin
        `);

      const bestVoucher = (vouchersByRoom[room.MaTin] || [])[0] || null;
      const distKm = calculateDistanceKm(room.ViDo, room.KinhDo, targetUni.ViDo, targetUni.KinhDo);
      const floodAssessment = assessFloodRecordsNearby(room.ViDo, room.KinhDo, targetUni.ViDo, targetUni.KinhDo, floodPoints);
      const costEstimate = calculateMonthlyCost(room, {
        occupantCount: occupantCount !== undefined ? occupantCount : 1,
        vehicleCount: vehicleCount !== undefined ? vehicleCount : 1,
        estimatedKwh,
        estimatedM3,
        voucher: bestVoucher
          ? { LoaiGiam: bestVoucher.loaiGiam, GiaTriGiam: bestVoucher.giaTriGiam, GiamToiDa: bestVoucher.giamToiDa }
          : null,
      });

      const pros = [];
      const cons = [];
      if (distKm !== null && distKm <= 1.0) pros.push(`Gần trường (${formatStraightLineDistance(distKm, targetUni.MaVietTat || 'trường')})`);
      if (room.DonViDien === 'MIEN_PHI' && room.DonViNuoc === 'MIEN_PHI') pros.push('Đã gồm điện nước trong giá thuê');
      if (room.ChuTroXacMinh) pros.push('Đã xác minh chủ trọ');
      if (bestVoucher) pros.push(bestVoucher.shortHeadline);
      if (room.GioGiacTuDo) pros.push('Giờ giấc tự do');

      if (costEstimate.hasMissingFees) cons.push(`Còn thiếu thông tin: ${costEstimate.missingFees.join(', ')}`);
      if (floodAssessment.points.length > 0) cons.push(`Có ${floodAssessment.points.length} điểm từng ghi nhận ngập gần khu vực`);
      if (room.ChungChu) cons.push('Ở chung chủ');

      compared.push({
        ...room,
        thumbnail: room.AnhChinh || null,
        amenities: amRes.recordset,
        distanceKm: distKm,
        distanceLabel: formatStraightLineDistance(distKm, targetUni.MaVietTat || targetUni.TenTruong),
        floodAssessment,
        costEstimate,
        bestVoucher,
        pros,
        cons,
      });
    }

    return res.json({
      success: true,
      targetUniversity: `${targetUni.TenTruong} (${targetUni.CoSo})`,
      targetUniversityId: targetUni.MaTruong,
      rooms: compared,
      unavailableIds,
    });
  } catch (err) {
    console.error('[Rooms Compare Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa so sánh được các phòng đã chọn.' });
  }
});

/**
 * 4. GET /api/rooms/:id/cost-estimate
 * Server-side interactive cost calculator endpoint used by RoomDetailPage so UI never duplicates math.
 */
router.get('/:id/cost-estimate', optionalAuth, async (req, res) => {
  try {
    const roomId = parseInt(req.params.id, 10);
    if (!Number.isInteger(roomId) || roomId <= 0) {
      return res.status(400).json({ success: false, message: 'Mã phòng không hợp lệ.' });
    }

    const pool = await getPool();
    const roomRes = await pool.request().input('id', sql.Int, roomId).query('SELECT * FROM TINDANG WHERE MaTin = @id');
    if (roomRes.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'Tin không còn hiển thị.' });
    }

    const room = roomRes.recordset[0];
    const hasTenantRecord = await checkTenantRecord(pool, roomId, req.user?.userId);
    if (!canViewListing(room, req.user, hasTenantRecord)) {
      return res.status(404).json({ success: false, message: 'Tin không còn hiển thị.' });
    }

    const vouchersByRoom = isListingPubliclyAvailable(room)
      ? await getActiveVouchersByRoomIds(pool, { [room.MaTin]: room })
      : {};
    const bestVoucher = (vouchersByRoom[room.MaTin] || [])[0] || null;

    const costCalculation = calculateMonthlyCost(room, {
      occupantCount: req.query.occupantCount,
      vehicleCount: req.query.vehicleCount,
      estimatedKwh: req.query.estimatedKwh,
      estimatedM3: req.query.estimatedM3,
      voucher: bestVoucher
        ? { LoaiGiam: bestVoucher.loaiGiam, GiaTriGiam: bestVoucher.giaTriGiam, GiamToiDa: bestVoucher.giamToiDa }
        : null,
    });

    if (!costCalculation.isValid) {
      return res.status(400).json({
        success: false,
        message: costCalculation.errors.join(' '),
        errors: costCalculation.errors,
      });
    }

    return res.json({
      success: true,
      roomId: room.MaTin,
      costCalculation,
      bestVoucher,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa tính được chi phí cho phòng này.' });
  }
});

async function checkTenantRecord(pool, maTin, userId) {
  if (!userId) return false;
  const r = await pool
    .request()
    .input('maTin', sql.Int, maTin)
    .input('uid', sql.Int, userId)
    .query(`
      SELECT TOP 1 1 AS ok FROM LICHXEMPHONG WHERE MaTin = @maTin AND MaNguoiThue = @uid
      UNION ALL
      SELECT TOP 1 1 AS ok FROM YEUCAUUUDAI WHERE MaTin = @maTin AND MaNguoiThue = @uid
    `);
  return r.recordset.length > 0;
}

/**
 * 5. GET /api/rooms/:id
 * Checks unified visibility BEFORE incrementing LuotXem.
 * Returns 404 "Tin không còn hiển thị" if hidden/unapproved/expired/full for unauthorized viewer.
 */
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const roomId = parseInt(req.params.id, 10);
    if (!Number.isInteger(roomId) || roomId <= 0) {
      return res.status(404).json({ success: false, message: 'Tin không còn hiển thị.' });
    }

    const pool = await getPool();
    const roomRes = await pool
      .request()
      .input('id', sql.Int, roomId)
      .query(`
        SELECT t.*, lp.TenLoaiPhong, kv.TenKhuVuc, kv.QuanHuyen, kv.TinhThanh,
               u.HoTen AS TenChuTro, u.SoDienThoai AS SdtChuTro, u.AnhDaiDien AS AnhChuTro,
               ct.DaXacMinh AS ChuTroXacMinh, ct.DanhGiaTrungBinh, ct.TongSoDanhGia
        FROM TINDANG t
        LEFT JOIN LOAIPHONG lp ON t.MaLoaiPhong = lp.MaLoaiPhong
        LEFT JOIN KHUVUC kv ON t.MaKhuVuc = kv.MaKhuVuc
        LEFT JOIN NGUOIDUNG u ON t.MaChutro = u.MaNguoiDung
        LEFT JOIN CHUTRO ct ON t.MaChutro = ct.MaNguoiDung
        WHERE t.MaTin = @id
      `);

    if (roomRes.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'Tin không còn hiển thị.' });
    }

    const room = roomRes.recordset[0];
    const hasTenantRecord = await checkTenantRecord(pool, roomId, req.user?.userId);

    if (!canViewListing(room, req.user, hasTenantRecord)) {
      return res.status(404).json({ success: false, message: 'Tin không còn hiển thị.' });
    }

    // Increment view count ONLY after visibility check passes AND viewer is not the owner
    const isOwner = req.user && Number(req.user.userId) === Number(room.MaChutro);
    if (isListingPubliclyAvailable(room) && !isOwner) {
      await pool.request().input('id', sql.Int, roomId).query('UPDATE TINDANG SET LuotXem = LuotXem + 1 WHERE MaTin = @id');
      room.LuotXem = (room.LuotXem || 0) + 1;
    }

    const imagesRes = await pool
      .request()
      .input('id', sql.Int, roomId)
      .query('SELECT DuongDan, LaAnhChinh, ThuTu FROM HINHANHTIN WHERE MaTin = @id ORDER BY LaAnhChinh DESC, ThuTu ASC');

    const amRes = await pool
      .request()
      .input('id', sql.Int, roomId)
      .query(`
        SELECT ti.MaTienIch, ti.TenTienIch, ti.BieuTuong
        FROM TINDANG_TIENICH tt JOIN TIENICH ti ON tt.MaTienIch = ti.MaTienIch
        WHERE tt.MaTin = @id
      `);

    const revRes = await pool
      .request()
      .input('id', sql.Int, roomId)
      .query(`
        SELECT d.MaDanhGia, d.DiemDanhGia AS SoSao, d.NhanXet AS BinhLuan, d.DaXacThucThue, d.LoaiBangChung, d.NgayTao,
               u.HoTen AS TenNguoiDanhGia
        FROM DANHGIA d
        JOIN NGUOIDUNG u ON d.MaNguoiDung = u.MaNguoiDung
        WHERE d.MaTin = @id
        ORDER BY d.NgayTao DESC
      `);

    const uniRes = await pool.request().query('SELECT * FROM TRUONGDAIHOC WHERE TrangThaiHienThi = 1');
    const floodRes = await pool.request().query('SELECT * FROM KHUYENVUNGNGAP WHERE KichHoat = 1');

    const nearbyUniversities = uniRes.recordset
      .map((u) => {
        const distKm = calculateDistanceKm(room.ViDo, room.KinhDo, u.ViDo, u.KinhDo);
        return {
          id: u.MaTruong,
          code: u.MaVietTat,
          name: `${u.TenTruong} (${u.CoSo})`,
          distanceKm: distKm,
          distanceLabel: formatStraightLineDistance(distKm, u.MaVietTat || u.TenTruong),
        };
      })
      .sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));

    const nearestUni = uniRes.recordset.find((u) => u.MaTruong === nearbyUniversities[0]?.id);
    const floodAssessment = assessFloodRecordsNearby(
      room.ViDo,
      room.KinhDo,
      nearestUni?.ViDo,
      nearestUni?.KinhDo,
      floodRes.recordset
    );

    const isPublic = isListingPubliclyAvailable(room);
    const vouchersByRoom = isPublic ? await getActiveVouchersByRoomIds(pool, { [room.MaTin]: room }) : {};
    const activeVouchers = vouchersByRoom[room.MaTin] || [];
    const bestVoucher = activeVouchers[0] || null;

    const costCalculation = calculateMonthlyCost(room, {
      occupantCount: 1,
      vehicleCount: 1,
      voucher: bestVoucher
        ? { LoaiGiam: bestVoucher.loaiGiam, GiaTriGiam: bestVoucher.giaTriGiam, GiamToiDa: bestVoucher.giamToiDa }
        : null,
    });

    // Check current user's saved state, existing appointments, and voucher claims on this listing
    let isSaved = false;
    let userAppointment = null;
    let userVoucherClaim = null;
    let reviewEligibility = { canReview: false, proofType: null };

    if (req.user) {
      const uid = req.user.userId;
      const fav = await pool
        .request()
        .input('uid', sql.Int, uid)
        .input('id', sql.Int, roomId)
        .query('SELECT 1 AS ok FROM PHONGYEUTHICH WHERE MaNguoiDung = @uid AND MaTin = @id');
      isSaved = fav.recordset.length > 0;

      const appts = await pool
        .request()
        .input('uid', sql.Int, uid)
        .input('id', sql.Int, roomId)
        .query(`
          SELECT TOP 1 * FROM LICHXEMPHONG
          WHERE MaNguoiThue = @uid AND MaTin = @id
          ORDER BY NgayTao DESC
        `);
      userAppointment = appts.recordset[0] || null;

      const claims = await pool
        .request()
        .input('uid', sql.Int, uid)
        .input('id', sql.Int, roomId)
        .query(`
          SELECT TOP 1 y.*, c.MaCode, c.TenUuDai
          FROM YEUCAUUUDAI y
          JOIN CHUONGTRINHUUDAI c ON y.MaUuDai = c.MaUuDai
          WHERE y.MaNguoiThue = @uid AND y.MaTin = @id
          ORDER BY y.NgayTao DESC
        `);
      userVoucherClaim = claims.recordset[0] || null;

      const rentedProof = await pool
        .request()
        .input('uid', sql.Int, uid)
        .input('id', sql.Int, roomId)
        .query(`SELECT TOP 1 MaYeuCau FROM YEUCAUUUDAI WHERE MaNguoiThue = @uid AND MaTin = @id AND TrangThai = 'DA_DUNG'`);
      const viewedProof = await pool
        .request()
        .input('uid', sql.Int, uid)
        .input('id', sql.Int, roomId)
        .query(`SELECT TOP 1 MaLich FROM LICHXEMPHONG WHERE MaNguoiThue = @uid AND MaTin = @id AND TrangThai = 'DA_HOAN_THANH'`);

      if (rentedProof.recordset.length > 0) {
        reviewEligibility = { canReview: true, proofType: 'DA_THUE', proofLabel: 'Đã thuê' };
      } else if (viewedProof.recordset.length > 0) {
        reviewEligibility = { canReview: true, proofType: 'DA_XEM_PHONG', proofLabel: 'Đã xem phòng' };
      }
    }

    return res.json({
      success: true,
      room: {
        ...room,
        images: imagesRes.recordset.map((i) => i.DuongDan), // Empty array if no images -> UI shows "Chưa có ảnh"
        amenities: amRes.recordset,
        reviews: revRes.recordset,
        nearbyUniversities,
        floodAssessment,
        costCalculation,
        activeVouchers,
        bestVoucher,
        availabilityStatus: getListingAvailabilityStatus(room),
        isPubliclyAvailable: isPublic,
        isSaved,
        userAppointment,
        userVoucherClaim,
        reviewEligibility,
      },
    });
  } catch (err) {
    console.error('[Room Detail Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa tải được thông tin phòng. Vui lòng thử lại.' });
  }
});

/**
 * 6. POST /api/rooms/:id/reviews
 * Strictly requires completed viewing (DA_HOAN_THANH -> DA_XEM_PHONG) OR confirmed voucher/rental (DA_DUNG -> DA_THUE).
 * Canceled appointments NEVER grant review rights!
 */
router.post('/:id/reviews', authenticateToken, async (req, res) => {
  try {
    const roomId = parseInt(req.params.id, 10);
    const soSao = parseInt(req.body.soSao, 10);
    const binhLuan = String(req.body.binhLuan || '').trim();

    if (!Number.isInteger(soSao) || soSao < 1 || soSao > 5) {
      return res.status(400).json({ success: false, message: 'Số sao đánh giá phải từ 1 đến 5.' });
    }

    const pool = await getPool();
    const uid = req.user.userId;

    const rentedProof = await pool
      .request()
      .input('uid', sql.Int, uid)
      .input('id', sql.Int, roomId)
      .query(`SELECT TOP 1 MaYeuCau FROM YEUCAUUUDAI WHERE MaNguoiThue = @uid AND MaTin = @id AND TrangThai = 'DA_DUNG'`);

    const viewedProof = await pool
      .request()
      .input('uid', sql.Int, uid)
      .input('id', sql.Int, roomId)
      .query(`SELECT TOP 1 MaLich FROM LICHXEMPHONG WHERE MaNguoiThue = @uid AND MaTin = @id AND TrangThai = 'DA_HOAN_THANH'`);

    let loaiBangChung = null;
    let maYeuCau = null;
    let maLich = null;

    if (rentedProof.recordset.length > 0) {
      loaiBangChung = 'DA_THUE';
      maYeuCau = rentedProof.recordset[0].MaYeuCau;
    } else if (viewedProof.recordset.length > 0) {
      loaiBangChung = 'DA_XEM_PHONG';
      maLich = viewedProof.recordset[0].MaLich;
    } else {
      return res.status(403).json({
        success: false,
        message: 'Chỉ người đã hoàn thành xem phòng hoặc đã xác nhận thuê mới có thể gửi đánh giá.',
      });
    }

    if (binhLuan.length < 20 || binhLuan.length > 1000) {
      return res.status(400).json({
        success: false,
        message: 'Nhận xét thực tế cần dài từ 20 đến 1.000 ký tự.',
      });
    }

    const parseSubScore = (val) => {
      const n = parseInt(val, 10);
      return Number.isInteger(n) && n >= 1 && n <= 5 ? n : soSao;
    };

    const ins = await pool
      .request()
      .input('maTin', sql.Int, roomId)
      .input('uid', sql.Int, uid)
      .input('soSao', sql.Int, soSao)
      .input('binhLuan', sql.NVarChar, binhLuan)
      .input('daXacThuc', sql.Bit, loaiBangChung === 'DA_THUE' ? 1 : 0)
      .input('loai', sql.VarChar, loaiBangChung)
      .input('maLich', sql.Int, maLich)
      .input('maYC', sql.Int, maYeuCau)
      .input('dViTri', sql.Int, parseSubScore(req.body.diemViTri))
      .input('dGiaCa', sql.Int, parseSubScore(req.body.diemGiaCa))
      .input('dVeSinh', sql.Int, parseSubScore(req.body.diemVeSinh))
      .input('dAnNinh', sql.Int, parseSubScore(req.body.diemAnNinh))
      .input('dChuTro', sql.Int, parseSubScore(req.body.diemChuTro))
      .query(`
        INSERT INTO DANHGIA (
          MaTin, MaNguoiDung, DiemDanhGia, NhanXet, DaXacThucThue, LoaiBangChung, MaLich, MaYeuCauUuDai,
          DiemViTri, DiemGiaCa, DiemVeSinh, DiemAnNinh, DiemChuTro
        )
        OUTPUT INSERTED.*
        VALUES (
          @maTin, @uid, @soSao, @binhLuan, @daXacThuc, @loai, @maLich, @maYC,
          @dViTri, @dGiaCa, @dVeSinh, @dAnNinh, @dChuTro
        )
      `);

    return res.status(201).json({
      success: true,
      review: ins.recordset[0],
      proofLabel: loaiBangChung === 'DA_THUE' ? 'Đã thuê' : 'Đã xem phòng',
      message: 'Đã gửi đánh giá thành công.',
    });
  } catch (err) {
    console.error('[Create Review Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa gửi được đánh giá.' });
  }
});

/**
 * 7. POST /api/rooms/:id/favorite
 */
router.post('/:id/favorite', authenticateToken, async (req, res) => {
  try {
    const roomId = parseInt(req.params.id, 10);
    const pool = await getPool();
    const uid = req.user.userId;

    const existing = await pool
      .request()
      .input('uid', sql.Int, uid)
      .input('maTin', sql.Int, roomId)
      .query('SELECT 1 AS ok FROM PHONGYEUTHICH WHERE MaNguoiDung = @uid AND MaTin = @maTin');

    if (existing.recordset.length > 0) {
      await pool.request().input('uid', sql.Int, uid).input('maTin', sql.Int, roomId).query('DELETE FROM PHONGYEUTHICH WHERE MaNguoiDung = @uid AND MaTin = @maTin');
      await pool
        .request()
        .input('maTin', sql.Int, roomId)
        .query('UPDATE TINDANG SET LuotLuu = CASE WHEN LuotLuu > 0 THEN LuotLuu - 1 ELSE 0 END WHERE MaTin = @maTin');
      return res.json({ success: true, saved: false, message: 'Đã bỏ lưu phòng.' });
    }

    await pool.request().input('uid', sql.Int, uid).input('maTin', sql.Int, roomId).query('INSERT INTO PHONGYEUTHICH (MaNguoiDung, MaTin) VALUES (@uid, @maTin)');
    await pool.request().input('maTin', sql.Int, roomId).query('UPDATE TINDANG SET LuotLuu = LuotLuu + 1 WHERE MaTin = @maTin');
    return res.json({ success: true, saved: true, message: 'Đã lưu phòng vào danh sách quan tâm.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa cập nhật được danh sách lưu.' });
  }
});

/**
 * 8. POST /api/rooms/:id/report
 * Signed-in users (Khách hàng or Chủ trọ) report inaccurate/rented/fraudulent listings -> Admin queue.
 */
router.post('/:id/report', authenticateToken, async (req, res) => {
  try {
    const roomId = parseInt(req.params.id, 10);
    const lyDo = String(req.body.lyDo || '').trim();
    const bangChung = String(req.body.bangChung || '').trim();

    if (!Number.isInteger(roomId) || roomId <= 0) {
      return res.status(400).json({ success: false, message: 'Mã tin đăng không hợp lệ.' });
    }
    if (!lyDo || lyDo.length < 5) {
      return res.status(400).json({ success: false, message: 'Vui lòng nêu rõ lý do phản ánh (tối thiểu 5 ký tự).' });
    }

    const pool = await getPool();
    const roomRes = await pool
      .request()
      .input('id', sql.Int, roomId)
      .query('SELECT MaTin, MaChutro, TieuDe FROM TINDANG WHERE MaTin = @id');

    if (roomRes.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'Tin không còn hiển thị.' });
    }
    const room = roomRes.recordset[0];
    if (Number(room.MaChutro) === Number(req.user.userId)) {
      return res.status(400).json({ success: false, message: 'Bạn là chủ của tin đăng này. Hãy chỉnh sửa hoặc ẩn tin trong Kênh chủ trọ.' });
    }

    const dup = await pool
      .request()
      .input('uid', sql.Int, req.user.userId)
      .input('id', sql.Int, roomId)
      .query(`
        SELECT 1 AS ok FROM BAOCAOVIPHAM
        WHERE NguoiBaoCao = @uid AND LoaiDoiTuong = 'TINDANG' AND MaDoiTuong = @id AND TrangThai = 'CHO_XU_LY'
      `);

    if (dup.recordset.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'Bạn đã gửi báo cáo cho tin đăng này và đang chờ quản trị viên kiểm tra.',
      });
    }

    await pool
      .request()
      .input('uid', sql.Int, req.user.userId)
      .input('id', sql.Int, roomId)
      .input('lyDo', sql.NVarChar, lyDo)
      .input('bangChung', sql.NVarChar, bangChung || null)
      .query(`
        INSERT INTO BAOCAOVIPHAM (NguoiBaoCao, LoaiDoiTuong, MaDoiTuong, LyDo, BangChung, TrangThai)
        VALUES (@uid, 'TINDANG', @id, @lyDo, @bangChung, 'CHO_XU_LY')
      `);

    const admins = await pool
      .request()
      .query("SELECT MaNguoiDung FROM NGUOIDUNG WHERE VaiTro = 'QUANTRIVIEN' AND TrangThai = 'HOAT_DONG'");

    for (const adm of admins.recordset) {
      await pool
        .request()
        .input('uid', sql.Int, adm.MaNguoiDung)
        .input('title', sql.NVarChar, `Báo cáo tin đăng #${roomId}`)
        .input('body', sql.NVarChar, `${req.user.HoTen} phản ánh phòng "${room.TieuDe}": ${lyDo.slice(0, 120)}`)
        .input('link', sql.NVarChar, '/admin')
        .query(`
          INSERT INTO THONGBAO (MaNguoiDung, TieuDe, NoiDung, LoaiThongBao, DuongDan)
          VALUES (@uid, @title, @body, 'HE_THONG', @link)
        `);
    }

    return res.status(201).json({
      success: true,
      message: 'Đã gửi báo cáo tới quản trị viên kiểm tra. Cảm ơn bạn đã phản ánh.',
    });
  } catch (err) {
    console.error('[Report Room Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa gửi được báo cáo lúc này.' });
  }
});

module.exports = router;

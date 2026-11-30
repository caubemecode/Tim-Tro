const { query } = require('../config/db');
const { calculateDistanceKm, estimateTravelTime, checkRouteFloodRisk } = require('../utils/geoUtils');
const { calculateRentalCosts } = require('../utils/costCalculator');

/**
 * Intelligent Intent & Query Extractor from Vietnamese user message
 */
function extractUserRentalCriteria(userMessage) {
  const text = (userMessage || '').toLowerCase();

  const criteria = {
    university: null,
    maxRent: null,
    minRent: null,
    maxDistanceKm: null,
    amenities: [],
    occupants: 1,
    avoidFlood: false,
    compareRoomIds: [],
    intent: 'general_chat' // 'search_rooms', 'compare_rooms', 'safety_advice', 'flood_query', 'cost_calculation', 'general_chat'
  };

  // Check university
  if (text.includes('haui') || text.includes('công nghiệp') || text.includes('nhổn')) {
    criteria.university = 'HaUI_CS1';
  } else if (text.includes('tây tựu') || text.includes('cơ sở 2')) {
    criteria.university = 'HaUI_CS2';
  } else if (text.includes('tmu') || text.includes('thương mại')) {
    criteria.university = 'TMU';
  } else if (text.includes('uet') || text.includes('vnu') || text.includes('quốc gia')) {
    criteria.university = 'VNU_UET';
  }

  // Check budget / price (e.g. "dưới 3 triệu", "3tr", "2.5 triệu", "khoảng 2tr5", "dưới 2tr")
  const priceRegex = /(dưới|tầm|khoảng|tối đa|ngân sách)?\s*([0-9]+[.,]?[0-9]*)\s*(triệu|tr|lít)/i;
  const priceMatch = text.match(priceRegex);
  if (priceMatch) {
    let numStr = priceMatch[2].replace(',', '.');
    let val = parseFloat(numStr);
    if (!isNaN(val)) {
      criteria.maxRent = Math.round(val * 1000000);
      criteria.intent = 'search_rooms';
    }
  }

  // Check distance (e.g. "gần trường", "dưới 1km", "bán kính 2km")
  const distRegex = /(bán kính|cách trường|khoảng cách|dưới)?\s*([0-9]+[.,]?[0-9]*)\s*(km|cây|mét|m)/i;
  const distMatch = text.match(distRegex);
  if (distMatch) {
    let numStr = distMatch[2].replace(',', '.');
    let val = parseFloat(numStr);
    if (distMatch[3].toLowerCase() === 'm' || distMatch[3].toLowerCase() === 'mét') {
      criteria.maxDistanceKm = val / 1000;
    } else {
      criteria.maxDistanceKm = val;
    }
    criteria.intent = 'search_rooms';
  } else if (text.includes('gần trường') || text.includes('đi bộ')) {
    criteria.maxDistanceKm = 1.5;
  }

  // Check amenities
  if (text.includes('điều hòa') || text.includes('máy lạnh')) criteria.amenities.push('air_conditioner');
  if (text.includes('nóng lạnh') || text.includes('bình nóng')) criteria.amenities.push('water_heater');
  if (text.includes('máy giặt')) criteria.amenities.push('washing_machine');
  if (text.includes('tủ lạnh')) criteria.amenities.push('refrigerator');
  if (text.includes('kệ bếp') || text.includes('bếp') || text.includes('nấu ăn')) criteria.amenities.push('kitchen');
  if (text.includes('khóa vân tay') || text.includes('an ninh')) criteria.amenities.push('security');
  if (text.includes('ban công')) criteria.amenities.push('balcony');
  if (text.includes('thang máy')) criteria.amenities.push('elevator');

  // Check occupants (e.g. "ở 2 người", "2 bạn", "3 người")
  const occMatch = text.match(/([0-9]+)\s*(người|bạn|đứa)/i);
  if (occMatch) {
    criteria.occupants = parseInt(occMatch[1], 10);
  }

  // Check flood concern
  if (text.includes('ngập') || text.includes('mưa') || text.includes('lụt') || text.includes('triều cường')) {
    criteria.avoidFlood = true;
    if (criteria.intent === 'general_chat') criteria.intent = 'flood_query';
  }

  // Check compare intent (e.g. "so sánh phòng 1 và 3", "so sánh phòng số 1 và số 2")
  const compMatch = text.match(/(so sánh|khác nhau|nên chọn).*(phòng|số)\s*([0-9]+).*(và|với)?\s*(phòng|số)?\s*([0-9]+)/i);
  if (compMatch) {
    criteria.intent = 'compare_rooms';
    criteria.compareRoomIds = [parseInt(compMatch[3], 10), parseInt(compMatch[6], 10)];
  } else if (text.includes('so sánh')) {
    criteria.intent = 'compare_rooms';
  }

  // Check safety advice
  if (text.includes('lừa đảo') || text.includes('cọc tiền') || text.includes('hợp đồng') || text.includes('an toàn')) {
    criteria.intent = 'safety_advice';
  }

  if (text.includes('tìm phòng') || text.includes('thuê trọ') || text.includes('gợi ý phòng')) {
    criteria.intent = 'search_rooms';
  }

  return criteria;
}

/**
 * Execute real database query based on criteria
 */
async function executeRoomSearch(criteria) {
  // Target university (default HaUI CS1)
  let uniCode = criteria.university || 'HaUI_CS1';
  let uniRes = await query(`SELECT MaTruong, TenTruong, CoSo, ViDo, KinhDo FROM [dbo].[TRUONGDAIHOC] WHERE MaVietTat = @uniCode`, { uniCode });
  let uni = uniRes.recordset[0] || { MaTruong: 1, TenTruong: 'Đại học Công nghiệp Hà Nội', CoSo: 'Cơ sở 1 (Nhổn)', ViDo: 21.05374, KinhDo: 105.73511 };

  // Fetch approved rooms
  let sqlText = `
    SELECT t.MaTin, t.TieuDe, t.MoTa, t.DiaChiChiTiet, t.ViDo, t.KinhDo, t.DienTich,
           t.GiaThue, t.TienCoc, t.GiaDien, t.GiaNuoc, t.PhiDichVu, t.PhiGuiXe,
           t.GioGiacTuDo, t.ChoNuoiThuCung, t.ChungChu,
           lp.TenLoaiPhong, kv.TenKhuVuc,
           nd.HoTen AS TenChuTro, ct.DaXacMinh AS ChuTroXacMinh, ct.DanhGiaTrungBinh AS ChuTroDanhGia
    FROM [dbo].[TINDANG] t
    INNER JOIN [dbo].[LOAIPHONG] lp ON t.MaLoaiPhong = lp.MaLoaiPhong
    INNER JOIN [dbo].[KHUVUC] kv ON t.MaKhuVuc = kv.MaKhuVuc
    INNER JOIN [dbo].[NGUOIDUNG] nd ON t.MaChutro = nd.MaNguoiDung
    LEFT JOIN [dbo].[CHUTRO] ct ON t.MaChutro = ct.MaNguoiDung
    WHERE t.TrangThai = 'DA_DUYET' AND t.PhongTrong = 1
  `;
  const params = {};

  if (criteria.maxRent) {
    sqlText += ` AND t.GiaThue <= @maxRent`;
    params.maxRent = criteria.maxRent;
  }

  const result = await query(sqlText, params);
  let rooms = result.recordset;

  // Flood points
  const floodRes = await query(`SELECT * FROM [dbo].[KHUYENVUNGNGAP] WHERE KichHoat = 1`);
  const floodPoints = floodRes.recordset;

  // Photos
  if (rooms.length > 0) {
    const roomIds = rooms.map(r => r.MaTin);
    const photosRes = await query(`SELECT MaTin, DuongDan FROM [dbo].[HINHANHTIN] WHERE MaTin IN (${roomIds.join(',')}) AND LaAnhChinh = 1`);
    const photoMap = {};
    photosRes.recordset.forEach(p => { photoMap[p.MaTin] = p.DuongDan; });

    rooms = rooms.map(r => {
      const distance = calculateDistanceKm(r.ViDo, r.KinhDo, uni.ViDo, uni.KinhDo);
      const travel = estimateTravelTime(distance);
      const costs = calculateRentalCosts(r, criteria.occupants || 1);
      const flood = checkRouteFloodRisk(r.ViDo, r.KinhDo, uni.ViDo, uni.KinhDo, floodPoints);

      return {
        ...r,
        thumbnail: photoMap[r.MaTin] || 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=600',
        distanceKm: distance,
        travelTime: travel,
        costs,
        flood
      };
    });

    if (criteria.maxDistanceKm) {
      rooms = rooms.filter(r => r.distanceKm <= criteria.maxDistanceKm);
    }

    if (criteria.avoidFlood) {
      rooms.sort((a, b) => (a.flood.riskLevel === 'AN_TOAN' ? -1 : 1));
    } else {
      rooms.sort((a, b) => a.distanceKm - b.distanceKm);
    }
  }

  return {
    university: uni,
    rooms: rooms.slice(0, 5) // Top 5 relevant rooms
  };
}

module.exports = {
  extractUserRentalCriteria,
  executeRoomSearch
};

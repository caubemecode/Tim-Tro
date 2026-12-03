

function isValidCoord(lat, lng) {
  if (lat === null || lat === undefined || lng === null || lng === undefined) return false;
  const a = Number(lat);
  const b = Number(lng);
  return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a) <= 90 && Math.abs(b) <= 180 && (a !== 0 || b !== 0);
}

/**
 * Haversine straight-line distance in kilometers. Returns null if coordinates missing.
 */
function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  if (!isValidCoord(lat1, lon1) || !isValidCoord(lat2, lon2)) return null;
  const R = 6371;
  const dLat = ((Number(lat2) - Number(lat1)) * Math.PI) / 180;
  const dLon = ((Number(lon2) - Number(lon1)) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((Number(lat1) * Math.PI) / 180) *
      Math.cos((Number(lat2) * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

function formatStraightLineDistance(distanceKm, targetName = 'trường') {
  if (distanceKm === null || distanceKm === undefined) {
    return 'Chưa có tọa độ để tính khoảng cách';
  }
  const formatted = String(distanceKm).replace('.', ',');
  return `Cách ${targetName} khoảng ${formatted} km theo đường thẳng`;
}

/**
 * Shortest distance from point P to segment AB (in km, approximate local projection).
 */
function distanceToSegmentKm(pLat, pLng, aLat, aLng, bLat, bLng) {
  const distAP = calculateDistanceKm(aLat, aLng, pLat, pLng);
  const distBP = calculateDistanceKm(bLat, bLng, pLat, pLng);
  const distAB = calculateDistanceKm(aLat, aLng, bLat, bLng);
  if (distAP === null || distBP === null || distAB === null) return null;
  if (distAB < 0.01) return distAP;

  const dx = bLng - aLng;
  const dy = bLat - aLat;
  const t = Math.max(0, Math.min(1, ((pLng - aLng) * dx + (pLat - aLat) * dy) / (dx * dx + dy * dy)));
  const projLng = aLng + t * dx;
  const projLat = aLat + t * dy;
  return calculateDistanceKm(pLat, pLng, projLat, projLng);
}

/**
 * Reports recorded flood points near a room or along the straight-line corridor to a campus.
 * Never claims "tuyến hôm nay an toàn".
 */
function assessFloodRecordsNearby(roomLat, roomLng, uniLat, uniLng, floodPoints = []) {
  if (!isValidCoord(roomLat, roomLng)) {
    return {
      status: 'CHUA_CO_THONG_TIN',
      label: 'Chưa có thông tin',
      message: 'Tin đăng chưa có tọa độ nên chưa đối chiếu được điểm từng ghi nhận ngập gần khu vực.',
      points: [],
    };
  }

  if (!Array.isArray(floodPoints) || floodPoints.length === 0) {
    return {
      status: 'CHUA_CO_THONG_TIN',
      label: 'Chưa có thông tin',
      message: 'Chưa có dữ liệu điểm ngập trong hệ thống cho khu vực này.',
      points: [],
    };
  }

  const hasUni = isValidCoord(uniLat, uniLng);
  const nearby = [];

  for (const fp of floodPoints) {
    if (!isValidCoord(fp.ViDo, fp.KinhDo)) continue;
    const distFromRoom = calculateDistanceKm(roomLat, roomLng, fp.ViDo, fp.KinhDo);
    const distToCorridor = hasUni
      ? distanceToSegmentKm(fp.ViDo, fp.KinhDo, roomLat, roomLng, uniLat, uniLng)
      : distFromRoom;

    if ((distFromRoom !== null && distFromRoom <= 1.2) || (distToCorridor !== null && distToCorridor <= 0.45)) {
      nearby.push({
        maDiemNgap: fp.MaDiemNgap,
        tenDiemNgap: fp.TenDiemNgap,
        doanDuong: fp.DoanDuong || null,
        mucDoNgap: fp.MucDoNgap,
        moTa: fp.MoTa || null,
        nguonDuLieu: fp.NguonDuLieu || 'Chưa rõ nguồn',
        ngayGhiNhan: fp.NgayTao || null,
        xacMinhChinhThuc: Boolean(fp.XacMinhChinhThuc),
        distanceFromRoomKm: distFromRoom,
      });
    }
  }

  nearby.sort((a, b) => (a.distanceFromRoomKm ?? 99) - (b.distanceFromRoomKm ?? 99));

  if (nearby.length > 0) {
    return {
      status: 'CO_DIEM_GHI_NHAN',
      label: 'Điểm từng ghi nhận ngập gần khu vực',
      message: `Ghi nhận ${nearby.length} điểm từng có báo cáo ngập gần khu vực phòng hoặc gần hướng tới trường. Tình trạng thực tế phụ thuộc lượng mưa từng thời điểm.`,
      points: nearby,
    };
  }

  return {
    status: 'CHUA_CO_THONG_TIN',
    label: 'Chưa có thông tin ngập gần phòng',
    message: 'Chưa có điểm ngập nào được ghi nhận trong bán kính 1,2 km trên dữ liệu hiện có. Đây không phải cam kết tuyến đường không ngập khi mưa lớn.',
    points: [],
  };
}

module.exports = {
  isValidCoord,
  calculateDistanceKm,
  formatStraightLineDistance,
  assessFloodRecordsNearby,
};

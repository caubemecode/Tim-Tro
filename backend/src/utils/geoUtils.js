/**
 * Calculate distance in km between two coordinate points using Haversine formula
 */
function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371; // Radius of Earth in kilometers
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const d = R * c;
  return Math.round(d * 100) / 100; // Round to 2 decimal places
}

/**
 * Estimate travel time in minutes based on distance in Hanoi urban traffic
 */
function estimateTravelTime(distanceKm) {
  // Motorbike average speed ~20 km/h in urban peak, walking ~4.5 km/h
  const motorbikeMin = Math.max(2, Math.round((distanceKm / 20) * 60));
  const walkingMin = Math.round((distanceKm / 4.5) * 60);

  return {
    motorbikeMinutes: motorbikeMin,
    walkingMinutes: walkingMin,
    distanceKm
  };
}

/**
 * Check if a direct route or corridor between room and university passes near known flood points
 * @param {number} roomLat 
 * @param {number} roomLng 
 * @param {number} uniLat 
 * @param {number} uniLng 
 * @param {Array} floodPoints Array of points from KHUYENVUNGNGAP
 * @param {number} thresholdKm Buffer distance to warn (default 0.35 km)
 */
function checkRouteFloodRisk(roomLat, roomLng, uniLat, uniLng, floodPoints, thresholdKm = 0.35) {
  const dangerousPoints = [];

  for (const fp of floodPoints) {
    // 1. Check distance to room
    const distToRoom = calculateDistanceKm(roomLat, roomLng, fp.ViDo, fp.KinhDo);
    // 2. Check distance to university
    const distToUni = calculateDistanceKm(uniLat, uniLng, fp.ViDo, fp.KinhDo);
    // 3. Approximate distance to route line segment
    const totalDist = calculateDistanceKm(roomLat, roomLng, uniLat, uniLng);
    
    // Point lies approximately between endpoints if distToRoom + distToUni <= totalDist * 1.25
    if (distToRoom + distToUni <= totalDist * 1.35 || distToRoom <= thresholdKm || distToUni <= thresholdKm) {
      dangerousPoints.push({
        ...fp,
        distToRoomKm: distToRoom,
        distToUniKm: distToUni
      });
    }
  }

  let riskLevel = 'AN_TOAN';
  let message = 'Tuyến đường đi học tương đối thông thoáng, chưa ghi nhận điểm ngập cục bộ nghiêm trọng trên trục chính.';

  if (dangerousPoints.length > 0) {
    const hasSevere = dangerousPoints.some(p => p.MucDoNgap === 'NGHIEM_TRONG');
    if (hasSevere) {
      riskLevel = 'NGUY_CO_CAO';
      message = `Cảnh báo: Tuyến đường đi qua ${dangerousPoints.length} điểm có phản ánh ngập nặng khi mưa lớn (đặc biệt đoạn: ${dangerousPoints.map(p => p.TenDiemNgap).join(', ')}). Cần lưu ý lộ trình thay thế khi trời mưa.`;
    } else {
      riskLevel = 'CHU_Y';
      message = `Lưu ý: Có ${dangerousPoints.length} điểm ghi nhận đọng nước nhẹ/ngập mép đường (${dangerousPoints.map(p => p.TenDiemNgap).join(', ')}). Xe máy gầm thấp cần chú ý khi mưa dông lớn.`;
    }
  }

  return {
    riskLevel,
    message,
    floodPointsFound: dangerousPoints
  };
}

module.exports = {
  calculateDistanceKm,
  estimateTravelTime,
  checkRouteFloodRisk
};

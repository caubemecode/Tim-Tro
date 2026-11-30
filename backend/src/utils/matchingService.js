/**
 * MatchingService: Calculate roommate compatibility score (0 - 100)
 * Uses configurable weights and provides detailed human-readable explanation
 */
function calculateRoommateMatch(profileA, profileB, weights = null) {
  const w = weights || {
    budget: 0.25,
    location: 0.20,
    schedule: 0.20,
    cleanliness: 0.15,
    smoking: 0.10,
    lifestyle: 0.10
  };

  const explanations = [];
  let score = 0;

  // 1. Budget Compatibility (Weight: 25%)
  const budgetA = parseFloat(profileA.NganSachToiDa) || 2000000;
  const budgetB = parseFloat(profileB.NganSachToiDa) || 2000000;
  const budgetDiff = Math.abs(budgetA - budgetB);
  const avgBudget = (budgetA + budgetB) / 2;
  const budgetRatio = Math.max(0, 1 - budgetDiff / avgBudget);
  const budgetPoints = budgetRatio * (w.budget * 100);
  score += budgetPoints;

  if (budgetRatio >= 0.85) {
    explanations.push({
      criterion: 'Ngân sách thuê',
      status: 'PHU_HOP',
      detail: `Ngân sách hai bạn rất tương đồng (${budgetA.toLocaleString('vi-VN')}đ và ${budgetB.toLocaleString('vi-VN')}đ/tháng).`
    });
  } else if (budgetRatio >= 0.6) {
    explanations.push({
      criterion: 'Ngân sách thuê',
      status: 'CHAM_NHAN',
      detail: `Ngân sách có độ chênh lệch vừa phải (${budgetDiff.toLocaleString('vi-VN')}đ).`
    });
  } else {
    explanations.push({
      criterion: 'Ngân sách thuê',
      status: 'CHUA_PHU_HOP',
      detail: `Mức chi trả dự kiến chênh lệch đáng kể (${budgetDiff.toLocaleString('vi-VN')}đ).`
    });
  }

  // 2. Location Compatibility (Weight: 20%)
  const locA = (profileA.KhuVucMongMuon || '').toLowerCase();
  const locB = (profileB.KhuVucMongMuon || '').toLowerCase();
  // Check common keywords (Nhổn, Minh Khai, Cầu Diễn, Tây Tựu, HaUI, v.v.)
  const keywords = ['nhổn', 'minh khai', 'cầu diễn', 'tây tựu', 'phú diễn', 'phúc diễn', 'mai dịch', 'hồ tùng mậu', 'haui', 'nguyên xá'];
  let matchedLoc = false;
  for (const kw of keywords) {
    if (locA.includes(kw) && locB.includes(kw)) {
      matchedLoc = true;
      break;
    }
  }

  let locationPoints = 0;
  if (matchedLoc || locA === locB) {
    locationPoints = w.location * 100;
    explanations.push({
      criterion: 'Khu vực thuê mong muốn',
      status: 'PHU_HOP',
      detail: 'Cả hai đều có nguyện vọng tìm trọ cùng một khu vực quanh trường.'
    });
  } else {
    locationPoints = (w.location * 100) * 0.4;
    explanations.push({
      criterion: 'Khu vực thuê mong muốn',
      status: 'CHAM_NHAN',
      detail: `Khu vực mong muốn khác nhau (${profileA.KhuVucMongMuon} vs ${profileB.KhuVucMongMuon}), cần trao đổi thêm.`
    });
  }
  score += locationPoints;

  // 3. Sleep / Living Schedule (Weight: 20%)
  const scheduleA = profileA.GioNgu || '23:00 - 07:00';
  const scheduleB = profileB.GioNgu || '23:00 - 07:00';
  let schedulePoints = 0;
  if (scheduleA === scheduleB) {
    schedulePoints = w.schedule * 100;
    explanations.push({
      criterion: 'Giờ giấc sinh hoạt & ngủ nghỉ',
      status: 'PHU_HOP',
      detail: `Khung giờ nghỉ ngơi hoàn toàn đồng điệu (${scheduleA}).`
    });
  } else {
    schedulePoints = (w.schedule * 100) * 0.7;
    explanations.push({
      criterion: 'Giờ giấc sinh hoạt',
      status: 'CHAM_NHAN',
      detail: `Khung giờ ngủ nghỉ có thể xê xích nhẹ (${scheduleA} và ${scheduleB}).`
    });
  }
  score += schedulePoints;

  // 4. Cleanliness Level (Weight: 15%)
  const cleanA = parseInt(profileA.MucDoGonGang, 10) || 4;
  const cleanB = parseInt(profileB.MucDoGonGang, 10) || 4;
  const cleanDiff = Math.abs(cleanA - cleanB);
  let cleanRatio = 1 - cleanDiff / 4;
  const cleanPoints = cleanRatio * (w.cleanliness * 100);
  score += cleanPoints;

  if (cleanDiff <= 1) {
    explanations.push({
      criterion: 'Mức độ gọn gàng, sạch sẽ',
      status: 'PHU_HOP',
      detail: 'Tiêu chuẩn giữ gìn vệ sinh và phòng ốc rất tương đồng.'
    });
  } else {
    explanations.push({
      criterion: 'Mức độ gọn gàng',
      status: 'CHUA_PHU_HOP',
      detail: `Một bạn đề cao tính sạch sẽ ngăn nắp hơn (${cleanA}/5 so với ${cleanB}/5).`
    });
  }

  // 5. Smoking Habit (Weight: 10%) - Critical for students
  const smokeA = profileA.HutThuoc ? true : false;
  const smokeB = profileB.HutThuoc ? true : false;
  let smokePoints = 0;
  if (smokeA === smokeB) {
    smokePoints = w.smoking * 100;
    explanations.push({
      criterion: 'Thói quen thuốc lá',
      status: 'PHU_HOP',
      detail: smokeA ? 'Cả hai bạn đều chấp nhận hút thuốc.' : 'Cả hai bạn đều không hút thuốc lá trong phòng.'
    });
  } else {
    smokePoints = 0;
    explanations.push({
      criterion: 'Thói quen thuốc lá',
      status: 'CHUA_PHU_HOP',
      detail: 'Một bạn không thích mùi khói thuốc trong không gian sinh hoạt chung.'
    });
  }
  score += smokePoints;

  // 6. Lifestyle (Cooking, Pet, Guests) (Weight: 10%)
  let lifestyleMatches = 0;
  let totalLifestyleCriteria = 3;

  if (profileA.ThoiQuenNauAn === profileB.ThoiQuenNauAn) lifestyleMatches++;
  if (Boolean(profileA.NuoiThuCung) === Boolean(profileB.NuoiThuCung)) lifestyleMatches++;
  if (Boolean(profileA.TiepKhach) === Boolean(profileB.TiepKhach)) lifestyleMatches++;

  const lifestyleRatio = lifestyleMatches / totalLifestyleCriteria;
  const lifestylePoints = lifestyleRatio * (w.lifestyle * 100);
  score += lifestylePoints;

  explanations.push({
    criterion: 'Lối sống (Nấu ăn, Thú cưng, Bạn bè)',
    status: lifestyleRatio >= 0.6 ? 'PHU_HOP' : 'CHAM_NHAN',
    detail: `Trùng khớp ${lifestyleMatches}/${totalLifestyleCriteria} tiêu chí lối sống phụ.`
  });

  const finalScore = Math.min(100, Math.round(score));

  return {
    matchScore: finalScore,
    isCompatible: finalScore >= 50,
    explanations,
    matchedAt: new Date()
  };
}

module.exports = {
  calculateRoommateMatch
};

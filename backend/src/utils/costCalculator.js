/**
 * SafeStay Single-Source-of-Truth Cost & First-Month Voucher Calculator
 *
 * Rules:
 * - Integer VND math everywhere.
 * - Strictly distinguishes 0 (valid zero) vs null/undefined (missing) vs invalid negative/NaN.
 * - Explicit units per listing:
 *   - DonViDien: THEO_KWH | MIEN_PHI | CHUA_RO
 *   - DonViNuoc: THEO_M3 | THEO_NGUOI | THEO_PHONG | MIEN_PHI | CHUA_RO
 *   - DonViPhiDichVu: THEO_PHONG | THEO_NGUOI | MIEN_PHI | CHUA_RO
 *   - DonViGuiXe: THEO_XE | THEO_PHONG | MIEN_PHI | CHUA_RO
 * - Vehicle count is independent of occupant count.
 * - Missing fees are NEVER silently converted to 0; they are reported in missingFees.
 * - First-month rent vouchers apply ONLY to first-month base rent (never utilities, fees, or deposit).
 *   Percentage discounts floor after multiplication, then apply cap, then cap at first-month rent.
 */

const VALID_ELECTRIC_UNITS = ['THEO_KWH', 'MIEN_PHI', 'CHUA_RO'];
const VALID_WATER_UNITS = ['THEO_M3', 'THEO_NGUOI', 'THEO_PHONG', 'MIEN_PHI', 'CHUA_RO'];
const VALID_SERVICE_UNITS = ['THEO_PHONG', 'THEO_NGUOI', 'MIEN_PHI', 'CHUA_RO'];
const VALID_PARKING_UNITS = ['THEO_XE', 'THEO_PHONG', 'MIEN_PHI', 'CHUA_RO'];

const UNIT_LABELS = {
  THEO_KWH: 'đ/kWh',
  THEO_M3: 'đ/m³',
  THEO_NGUOI: 'đ/người/tháng',
  THEO_PHONG: 'đ/phòng/tháng',
  THEO_XE: 'đ/xe/tháng',
  MIEN_PHI: 'Miễn phí / đã gồm trong giá thuê',
  CHUA_RO: 'Chưa rõ đơn vị',
};

/**
 * Parses a numeric value while preserving 0 and rejecting negatives/NaN.
 * Returns { value: number | null, isValid: boolean, isMissing: boolean }
 */
function parseNonNegativeNumber(raw) {
  if (raw === null || raw === undefined || raw === '') {
    return { value: null, isValid: true, isMissing: true };
  }
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0) {
    return { value: null, isValid: false, isMissing: false };
  }
  return { value: num, isValid: true, isMissing: false };
}

function parseIntVnd(raw) {
  const p = parseNonNegativeNumber(raw);
  if (!p.isValid || p.isMissing) return p;
  return { value: Math.round(p.value), isValid: true, isMissing: false };
}

function resolveUnit(rawUnit, allowed, fallback = 'CHUA_RO') {
  if (rawUnit && allowed.includes(rawUnit)) return rawUnit;
  return fallback;
}

function calculateVoucherDiscount(baseRentRaw, voucher) {
  const rentParsed = parseIntVnd(baseRentRaw);
  if (!rentParsed.isValid || rentParsed.isMissing || rentParsed.value <= 0) {
    throw new Error('Giá thuê gốc không hợp lệ để tính ưu đãi.');
  }
  const baseRent = rentParsed.value;
  if (!voucher) {
    return {
      baseRent,
      discountAmount: 0,
      firstMonthRentAfterDiscount: baseRent,
    };
  }

  const loaiGiam = voucher.LoaiGiam || voucher.loaiGiam;
  const giaTriGiam = Number(voucher.GiaTriGiam ?? voucher.giaTriGiam);
  const giamToiDaRaw = voucher.GiamToiDa ?? voucher.giamToiDa;
  const giamToiDa =
    giamToiDaRaw === null || giamToiDaRaw === undefined || giamToiDaRaw === ''
      ? null
      : Number(giamToiDaRaw);

  if (!Number.isFinite(giaTriGiam) || giaTriGiam <= 0) {
    throw new Error('Giá trị ưu đãi phải lớn hơn 0.');
  }
  if (giamToiDa !== null && (!Number.isFinite(giamToiDa) || giamToiDa <= 0)) {
    throw new Error('Mức giảm tối đa phải lớn hơn 0.');
  }

  let rawDiscount = 0;
  if (loaiGiam === 'PHAN_TRAM') {
    if (giaTriGiam <= 0 || giaTriGiam > 100) {
      throw new Error('Tỷ lệ giảm phần trăm phải nằm trong khoảng (0, 100].');
    }
    rawDiscount = Math.floor((baseRent * giaTriGiam) / 100);
    if (giamToiDa !== null) {
      rawDiscount = Math.min(rawDiscount, Math.floor(giamToiDa));
    }
  } else if (loaiGiam === 'SO_TIEN') {
    rawDiscount = Math.floor(giaTriGiam);
  } else {
    throw new Error('Loại giảm giá không hợp lệ.');
  }

  const discountAmount = Math.max(0, Math.min(rawDiscount, baseRent));
  return {
    baseRent,
    discountAmount,
    firstMonthRentAfterDiscount: baseRent - discountAmount,
  };
}

/**
 * Full transparent monthly & move-in cost calculation for a room listing.
 */
function calculateMonthlyCost(room, options = {}) {
  const errors = [];

  const occParsed = parseNonNegativeNumber(options.occupantCount);
  const occupantCount = occParsed.isMissing
    ? 1
    : occParsed.isValid && occParsed.value >= 1
    ? Math.min(10, Math.round(occParsed.value))
    : (errors.push('Số người ở phải từ 1 trở lên.'), 1);

  const vehParsed = parseNonNegativeNumber(options.vehicleCount);
  const vehicleCount = vehParsed.isMissing
    ? 1
    : vehParsed.isValid
    ? Math.min(10, Math.round(vehParsed.value))
    : (errors.push('Số xe phải lớn hơn hoặc bằng 0.'), 0);

  const kwhParsed = parseNonNegativeNumber(options.estimatedKwh);
  const estimatedKwh = kwhParsed.isMissing
    ? 100
    : kwhParsed.isValid
    ? kwhParsed.value
    : (errors.push('Số điện kWh phải lớn hơn hoặc bằng 0.'), 0);

  const m3Parsed = parseNonNegativeNumber(options.estimatedM3);
  const estimatedM3 = m3Parsed.isMissing
    ? 2.5
    : m3Parsed.isValid
    ? m3Parsed.value
    : (errors.push('Số khối nước (m³) phải lớn hơn hoặc bằng 0.'), 0);

  const rentParsed = parseIntVnd(room.GiaThue);
  const baseRent = rentParsed.isValid && !rentParsed.isMissing ? rentParsed.value : 0;

  const depositParsed = parseIntVnd(room.TienCoc);
  const deposit = depositParsed.isValid && !depositParsed.isMissing ? depositParsed.value : null;

  const missingFees = [];

  const electricUnit = resolveUnit(room.DonViDien, VALID_ELECTRIC_UNITS, 'CHUA_RO');
  const electricPrice = parseIntVnd(room.GiaDien);
  let electric;
  if (electricUnit === 'MIEN_PHI') {
    electric = {
      unit: 'MIEN_PHI',
      unitLabel: UNIT_LABELS.MIEN_PHI,
      unitPrice: 0,
      amount: 0,
      isFixedMonthly: false,
      isMetered: false,
      isMissing: false,
      formula: 'Miễn phí / đã gồm trong tiền thuê',
    };
  } else if (electricUnit === 'THEO_KWH' && electricPrice.isValid && !electricPrice.isMissing) {
    const amount = Math.round(electricPrice.value * estimatedKwh);
    electric = {
      unit: 'THEO_KWH',
      unitLabel: UNIT_LABELS.THEO_KWH,
      unitPrice: electricPrice.value,
      amount,
      isFixedMonthly: false,
      isMetered: true,
      isMissing: false,
      formula: `${estimatedKwh} kWh × ${electricPrice.value.toLocaleString('vi-VN')} đ/kWh`,
    };
  } else {
    missingFees.push('Tiền điện (chưa rõ đơn giá hoặc đơn vị)');
    electric = {
      unit: 'CHUA_RO',
      unitLabel: UNIT_LABELS.CHUA_RO,
      unitPrice: electricPrice.value,
      amount: null,
      isFixedMonthly: false,
      isMetered: true,
      isMissing: true,
      formula: 'Chưa rõ đơn giá điện — cần hỏi trực tiếp chủ trọ',
    };
  }

  const waterUnit = resolveUnit(room.DonViNuoc, VALID_WATER_UNITS, 'CHUA_RO');
  const waterPrice = parseIntVnd(room.GiaNuoc);
  let water;
  if (waterUnit === 'MIEN_PHI') {
    water = {
      unit: 'MIEN_PHI',
      unitLabel: UNIT_LABELS.MIEN_PHI,
      unitPrice: 0,
      amount: 0,
      isFixedMonthly: false,
      isMetered: false,
      isMissing: false,
      formula: 'Miễn phí / đã gồm trong tiền thuê',
    };
  } else if (waterUnit === 'THEO_NGUOI' && waterPrice.isValid && !waterPrice.isMissing) {
    const amount = waterPrice.value * occupantCount;
    water = {
      unit: 'THEO_NGUOI',
      unitLabel: UNIT_LABELS.THEO_NGUOI,
      unitPrice: waterPrice.value,
      amount,
      isFixedMonthly: true,
      isMetered: false,
      isMissing: false,
      formula: `${occupantCount} người × ${waterPrice.value.toLocaleString('vi-VN')} đ/người`,
    };
  } else if (waterUnit === 'THEO_PHONG' && waterPrice.isValid && !waterPrice.isMissing) {
    const amount = waterPrice.value;
    water = {
      unit: 'THEO_PHONG',
      unitLabel: UNIT_LABELS.THEO_PHONG,
      unitPrice: waterPrice.value,
      amount,
      isFixedMonthly: true,
      isMetered: false,
      isMissing: false,
      formula: `${waterPrice.value.toLocaleString('vi-VN')} đ/phòng/tháng`,
    };
  } else if (waterUnit === 'THEO_M3' && waterPrice.isValid && !waterPrice.isMissing) {
    const totalM3 = estimatedM3 * occupantCount;
    const amount = Math.round(waterPrice.value * totalM3);
    water = {
      unit: 'THEO_M3',
      unitLabel: UNIT_LABELS.THEO_M3,
      unitPrice: waterPrice.value,
      amount,
      isFixedMonthly: false,
      isMetered: true,
      isMissing: false,
      formula: `${estimatedM3} m³/người × ${occupantCount} người × ${waterPrice.value.toLocaleString('vi-VN')} đ/m³`,
    };
  } else {
    missingFees.push('Tiền nước (chưa rõ đơn giá hoặc đơn vị)');
    water = {
      unit: 'CHUA_RO',
      unitLabel: UNIT_LABELS.CHUA_RO,
      unitPrice: waterPrice.value,
      amount: null,
      isFixedMonthly: false,
      isMetered: false,
      isMissing: true,
      formula: 'Chưa rõ đơn giá nước — cần hỏi trực tiếp chủ trọ',
    };
  }

  const serviceUnit = resolveUnit(room.DonViPhiDichVu, VALID_SERVICE_UNITS, 'CHUA_RO');
  const servicePrice = parseIntVnd(room.PhiDichVu);
  let service;
  if (serviceUnit === 'MIEN_PHI') {
    service = {
      unit: 'MIEN_PHI',
      unitLabel: UNIT_LABELS.MIEN_PHI,
      unitPrice: 0,
      amount: 0,
      isFixedMonthly: true,
      isMetered: false,
      isMissing: false,
      formula: 'Miễn phí dịch vụ chung',
    };
  } else if (serviceUnit === 'THEO_PHONG' && servicePrice.isValid && !servicePrice.isMissing) {
    service = {
      unit: 'THEO_PHONG',
      unitLabel: UNIT_LABELS.THEO_PHONG,
      unitPrice: servicePrice.value,
      amount: servicePrice.value,
      isFixedMonthly: true,
      isMetered: false,
      isMissing: false,
      formula: `${servicePrice.value.toLocaleString('vi-VN')} đ/phòng/tháng`,
    };
  } else if (serviceUnit === 'THEO_NGUOI' && servicePrice.isValid && !servicePrice.isMissing) {
    service = {
      unit: 'THEO_NGUOI',
      unitLabel: UNIT_LABELS.THEO_NGUOI,
      unitPrice: servicePrice.value,
      amount: servicePrice.value * occupantCount,
      isFixedMonthly: true,
      isMetered: false,
      isMissing: false,
      formula: `${occupantCount} người × ${servicePrice.value.toLocaleString('vi-VN')} đ/người`,
    };
  } else {
    missingFees.push('Phí dịch vụ chung (chưa rõ đơn giá hoặc đơn vị)');
    service = {
      unit: 'CHUA_RO',
      unitLabel: UNIT_LABELS.CHUA_RO,
      unitPrice: servicePrice.value,
      amount: null,
      isFixedMonthly: true,
      isMetered: false,
      isMissing: true,
      formula: 'Chưa rõ phí dịch vụ — cần xác nhận với chủ trọ',
    };
  }

  const parkingUnit = resolveUnit(room.DonViGuiXe, VALID_PARKING_UNITS, 'CHUA_RO');
  const parkingPrice = parseIntVnd(room.PhiGuiXe);
  let parking;
  if (parkingUnit === 'MIEN_PHI') {
    parking = {
      unit: 'MIEN_PHI',
      unitLabel: UNIT_LABELS.MIEN_PHI,
      unitPrice: 0,
      amount: 0,
      isFixedMonthly: true,
      isMetered: false,
      isMissing: false,
      formula: 'Miễn phí gửi xe',
    };
  } else if (parkingUnit === 'THEO_XE' && parkingPrice.isValid && !parkingPrice.isMissing) {
    parking = {
      unit: 'THEO_XE',
      unitLabel: UNIT_LABELS.THEO_XE,
      unitPrice: parkingPrice.value,
      amount: parkingPrice.value * vehicleCount,
      isFixedMonthly: true,
      isMetered: false,
      isMissing: false,
      formula: `${vehicleCount} xe × ${parkingPrice.value.toLocaleString('vi-VN')} đ/xe`,
    };
  } else if (parkingUnit === 'THEO_PHONG' && parkingPrice.isValid && !parkingPrice.isMissing) {
    parking = {
      unit: 'THEO_PHONG',
      unitLabel: UNIT_LABELS.THEO_PHONG,
      unitPrice: parkingPrice.value,
      amount: parkingPrice.value,
      isFixedMonthly: true,
      isMetered: false,
      isMissing: false,
      formula: `${parkingPrice.value.toLocaleString('vi-VN')} đ/phòng/tháng`,
    };
  } else {
    missingFees.push('Phí gửi xe (chưa rõ đơn giá hoặc đơn vị)');
    parking = {
      unit: 'CHUA_RO',
      unitLabel: UNIT_LABELS.CHUA_RO,
      unitPrice: parkingPrice.value,
      amount: null,
      isFixedMonthly: true,
      isMetered: false,
      isMissing: true,
      formula: 'Chưa rõ phí gửi xe — cần hỏi chủ trọ',
    };
  }

  const feeItems = [electric, water, service, parking];
  let fixedMonthlyFees = 0;
  let meteredMonthlyFees = 0;
  for (const item of feeItems) {
    if (item.amount !== null) {
      if (item.isMetered) meteredMonthlyFees += item.amount;
      else fixedMonthlyFees += item.amount;
    }
  }

  let voucherCalc = { baseRent, discountAmount: 0, firstMonthRentAfterDiscount: baseRent };
  if (options.voucher && baseRent > 0) {
    try {
      voucherCalc = calculateVoucherDiscount(baseRent, options.voucher);
    } catch (e) {
      errors.push(e.message);
    }
  }

  const knownMonthlyTotal = baseRent + fixedMonthlyFees + meteredMonthlyFees;
  const firstMonthRent = voucherCalc.firstMonthRentAfterDiscount;
  const firstMonthWithFixedFees = firstMonthRent + fixedMonthlyFees;
  const firstMonthTotalEstimated = firstMonthWithFixedFees + meteredMonthlyFees;
  const moveInCashExclMetered = firstMonthWithFixedFees + (deposit || 0);

  const subsequentMonthWithFixedFees = baseRent + fixedMonthlyFees;
  const subsequentMonthTotalEstimated = subsequentMonthWithFixedFees + meteredMonthlyFees;

  return {
    isValid: errors.length === 0,
    errors,
    hasMissingFees: missingFees.length > 0,
    missingFees,
    assumptions: {
      occupantCount,
      vehicleCount,
      estimatedKwh,
      estimatedM3,
    },
    components: {
      rent: { amount: baseRent, unit: 'THEO_THANG', unitLabel: 'đ/tháng' },
      electric,
      water,
      service,
      parking,
      deposit: {
        amount: deposit,
        isMissing: deposit === null,
        note: deposit === null ? 'Chưa ghi rõ tiền cọc' : 'Tiền cọc hoàn lại (không áp dụng ưu đãi)',
      },
    },
    // Backward-compatible breakdown field
    breakdown: {
      rent: baseRent,
      electric: electric.amount,
      water: water.amount,
      service: service.amount,
      parking: parking.amount,
    },
    totals: {
      baseRent,
      fixedMonthlyFees,
      meteredMonthlyFees,
      monthlyTotal: knownMonthlyTotal,
      perPersonMonthly: Math.round(knownMonthlyTotal / occupantCount),
      deposit,
      firstMonth: {
        discount: voucherCalc.discountAmount,
        rentAfterDiscount: firstMonthRent,
        withFixedFees: firstMonthWithFixedFees,
        estimatedTotal: firstMonthTotalEstimated,
        perPersonEstimated: Math.round(firstMonthTotalEstimated / occupantCount),
        moveInCashWithDepositExclMetered: moveInCashExclMetered,
      },
      subsequentMonth: {
        rent: baseRent,
        withFixedFees: subsequentMonthWithFixedFees,
        estimatedTotal: subsequentMonthTotalEstimated,
        perPersonEstimated: Math.round(subsequentMonthTotalEstimated / occupantCount),
      },
    },
  };
}

module.exports = {
  calculateMonthlyCost,
  calculateVoucherDiscount,
  parseNonNegativeNumber,
  parseIntVnd,
  VALID_ELECTRIC_UNITS,
  VALID_WATER_UNITS,
  VALID_SERVICE_UNITS,
  VALID_PARKING_UNITS,
  UNIT_LABELS,
};

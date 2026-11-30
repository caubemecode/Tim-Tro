/**
 * Calculate transparent, realistic monthly living cost for student rental
 * @param {Object} room Room record from database
 * @param {number} occupantCount Number of students living together (default 1 or 2)
 * @param {number} estimatedKwh Expected electricity consumption (kWh) per month (default 120 kWh)
 * @param {number} estimatedM3 Expected water consumption (m3) per person (default 2.5 m3)
 */
function calculateRentalCosts(room, occupantCount = 2, estimatedKwh = 120, estimatedM3 = 2.5) {
  const people = Math.max(1, parseInt(occupantCount, 10) || 1);
  const kwh = Math.max(0, parseFloat(estimatedKwh) || 120);
  const m3PerPerson = Math.max(0, parseFloat(estimatedM3) || 2.5);

  const giaThue = parseFloat(room.GiaThue) || 0;
  const tienCoc = parseFloat(room.TienCoc) || 0;
  const giaDien = parseFloat(room.GiaDien) || 0;
  const giaNuoc = parseFloat(room.GiaNuoc) || 0;
  const phiDichVu = parseFloat(room.PhiDichVu) || 0;
  const phiGuiXe = parseFloat(room.PhiGuiXe) || 0;

  // Monthly electricity total
  const tienDienThang = kwh * giaDien;

  // Monthly water total: If giaNuoc > 10,000 it is per m3, or flat fee per person
  const tienNuocThang = (giaNuoc > 5000) 
    ? (giaNuoc * m3PerPerson * people) 
    : (giaNuoc * people);

  // Service & Parking
  const tienDichVuThang = phiDichVu * people;
  const tienGuiXeThang = phiGuiXe * people;

  // Monthly total
  const tongChiPhiHangThang = giaThue + tienDienThang + tienNuocThang + tienDichVuThang + tienGuiXeThang;
  const chiPhiMoiNguoi = Math.round(tongChiPhiHangThang / people);

  // Initial payment required (First month rent + Security deposit)
  const soTienBanDau = giaThue + tienCoc;

  return {
    occupantCount: people,
    assumptions: {
      estimatedKwh: kwh,
      estimatedM3PerPerson: m3PerPerson,
      formula: 'Tổng chi phí = Tiền thuê + (Điện kWh × Đơn giá) + (Nước m³ × Đơn giá) + Dịch vụ + Gửi xe'
    },
    breakdown: {
      rent: giaThue,
      electricity: Math.round(tienDienThang),
      water: Math.round(tienNuocThang),
      service: Math.round(tienDichVuThang),
      parking: Math.round(tienGuiXeThang),
      deposit: tienCoc
    },
    totals: {
      monthlyTotal: Math.round(tongChiPhiHangThang),
      perPersonMonthly: chiPhiMoiNguoi,
      initialPaymentRequired: Math.round(soTienBanDau)
    }
  };
}

module.exports = {
  calculateRentalCosts
};

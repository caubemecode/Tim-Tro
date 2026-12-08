const { getPool, sql } = require('../config/db');
const {
  calculateDistanceKm,
  formatStraightLineDistance,
  assessFloodRecordsNearby,
} = require('../utils/geoUtils');
const { calculateMonthlyCost } = require('../utils/costCalculator');
const { publicListingSqlCondition, getListingAvailabilityStatus } = require('../utils/roomVisibility');
const { getActiveVouchersByRoomIds } = require('./voucherService');
const {
  CHATBOT_PERSONA_AND_TONE,
  FEW_SHOT_TRAINING_DIALOGUES,
} = require('../data/seedData');

function formatVnd(n) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return 'Chưa ghi';
  return `${Math.round(Number(n)).toLocaleString('vi-VN')} đ`;
}

// Phân tích mức giá và nhu cầu từ câu hỏi tự nhiên
function parseVietnameseBudget(text) {
  const lower = String(text || '').toLowerCase();
  let amount = null;

  const compactTr = lower.match(/(\d+)\s*(?:triệu|trieu|tr|củ|cu|m)\s*(?:(rưỡi|ruoi)|(\d{1,3}))\b/);
  if (compactTr) {
    const whole = parseInt(compactTr[1], 10);
    if (compactTr[2]) {
      amount = whole * 1000000 + 500000;
    } else if (compactTr[3]) {
      const fracStr = compactTr[3];
      const fracValue =
        fracStr.length === 1
          ? parseInt(fracStr, 10) * 100000
          : fracStr.length === 2
          ? parseInt(fracStr, 10) * 10000
          : parseInt(fracStr, 10) * 1000;
      amount = whole * 1000000 + fracValue;
    }
  }

  if (amount === null) {
    const decimalTr = lower.match(/(\d+(?:[.,]\d+)?)\s*(?:triệu|trieu|tr|củ|cu)\b/);
    if (decimalTr) {
      const val = parseFloat(decimalTr[1].replace(',', '.'));
      if (Number.isFinite(val) && val > 0) {
        amount = Math.round(val * 1000000);
      }
    }
  }

  if (amount === null) {
    const kMatch = lower.match(/(\d+(?:[.,]\d{3})*)\s*k\b/);
    if (kMatch) {
      const cleaned = parseInt(kMatch[1].replace(/[.,]/g, ''), 10);
      if (Number.isFinite(cleaned) && cleaned >= 500) {
        amount = cleaned * 1000;
      }
    }
  }

  if (amount === null) {
    const vndMatch = lower.match(/(\d{1,2}[.,]\d{3}[.,]\d{3})\s*(?:đ|vnd|đồng)?/);
    if (vndMatch) {
      const cleaned = parseInt(vndMatch[1].replace(/[.,]/g, ''), 10);
      if (Number.isFinite(cleaned) && cleaned >= 500000) amount = cleaned;
    }
  }

  const isTotalWithFees =
    /cả\s*phí|ca\s*phi|cả\s*điện\s*nước|ca\s*dien\s*nuoc|bao\s*điện\s*nước|bao\s*gồm\s*phí|tổng\s*chi\s*phí|tổng\s*tiền|tong\s*chi\s*phi|trọn\s*gói|tất\s*cả\s*phí|quay\s*đầu/i.test(
      lower
    );

  return {
    amount,
    budgetType: isTotalWithFees ? 'total_with_fees' : 'base_rent',
  };
}

const UNIVERSITY_KEYWORD_RULES = [
  { re: /cơ sở 2|co so 2|\bcs2\b|\bcs\s*2\b|tây tựu|tay tuu/i, code: 'HaUI_CS2' },
  { re: /thương mại|thuong mai|\btmu\b|mai dịch|mai dich|hồ tùng mậu|ho tung mau/i, code: 'TMU' },
  { re: /cảnh sát nhân dân phía nam|đh cảnh sát|cảnh sát quận 7/i, code: 'T05_CSND' },
  { re: /cảnh sát|canh sat|\bhvcs\b|cổ nhuế|co nhue/i, code: 'HVCS' },
  { re: /an ninh nhân dân thủ đức|đh an ninh/i, code: 'T04_ANND' },
  { re: /học viện an ninh|\bc500\b/i, code: 'C500' },
  { re: /kỹ thuật quân sự|\bmta\b/i, code: 'MTA' },
  { re: /quân y|\bvmmu\b/i, code: 'VMMU' },
  { re: /khoa học quân sự/i, code: 'MSA' },
  { re: /học viện hậu cần/i, code: 'MLA' },
  { re: /học viện hải quân/i, code: 'HVHQ' },
  { re: /sĩ quan không quân/i, code: 'SQKQ' },
  { re: /lục quân 2|nguyễn huệ/i, code: 'SQLQ2' },
  { re: /lục quân 1|trần quốc tuấn|trường quân sự|trường quân đội/i, code: 'SQLQ1' },
  { re: /phòng cháy chữa cháy|\bpccc\b/i, code: 'T06_PCCC' },
  { re: /mỏ|địa chất|\bhumg\b|đức thắng|duc thang/i, code: 'HUMG' },
  { re: /bách khoa đà nẵng|hòa khánh|\bdut\b/i, code: 'DUT' },
  { re: /kinh tế đà nẵng|mỹ an|\bdue\b/i, code: 'DUE' },
  { re: /duy tân|\bdtu\b/i, code: 'DTU' },
  { re: /pleiku|gia lai/i, code: 'NLU_PLEIKU' },
  { re: /đà lạt|lâm đồng/i, code: 'DLU' },
  { re: /nha trang|khánh hòa/i, code: 'NTU' },
  { re: /đại học vinh|nghệ an|bến thủy/i, code: 'VINH_UNI' },
  { re: /huế|an cựu/i, code: 'HUCE_HUE' },
  { re: /làng đại học|uit|công nghệ thông tin đhqg/i, code: 'VNUHCM_UIT' },
  { re: /bách khoa quận 10|tô hiến thành|lý thường kiệt/i, code: 'HCMUT_CS1' },
  { re: /sư phạm kỹ thuật|\bhcmute\b|võ văn ngân|hoàng diệu 2/i, code: 'HCMUTE' },
  { re: /hutech|bình thạnh|đường d5|điện biên phủ/i, code: 'HUTECH' },
  { re: /công nghiệp tphcm|\biuh\b|gò vấp|nguyễn văn bảo/i, code: 'IUH' },
  { re: /tôn đức thắng|\btdtu\b|rmit|quận 7|tân phong/i, code: 'TDTU' },
  { re: /kinh tế tphcm|\bueh\b/i, code: 'UEH' },
  { re: /thủ dầu một|bình dương/i, code: 'TDMU' },
  { re: /cần thơ|ninh kiều|xuân khánh/i, code: 'CTU' },
  { re: /hàng hải|hải phòng|lạch tray/i, code: 'VMU' },
  { re: /thái nguyên|z115/i, code: 'ICTU' },
  { re: /bách khoa hà nội|\bhust\b|đại cồ việt|trại cá|bách kinh xây/i, code: 'HUST' },
  { re: /kinh tế quốc dân|\bneu\b|giải phóng/i, code: 'NEU' },
  { re: /ngoại thương|\bftu\b|chùa láng|ngoại giao/i, code: 'FTU_HN' },
  { re: /bưu chính|\bptit\b|kiến trúc hà nội|văn quán|hà đông/i, code: 'PTIT_HN' },
  { re: /quốc gia|quoc gia|công nghệ|cong nghe|\buet\b|\bvnu\b|xuân thủy|xuan thuy/i, code: 'VNU_UET' },
  { re: /cơ sở 1|co so 1|\bcs1\b|\bcs\s*1\b|nhổn|nhon|minh khai|nguyên xá|nguyen xa|\bhaui\b|công nghiệp|cong nghiep/i, code: 'HaUI_CS1' },
];

function parseUserQuery(message) {
  const raw = String(message || '').trim();
  const lower = raw.toLowerCase();

  const criteria = {
    intent: 'FIND_ROOM',
    maxBudget: null,
    budgetType: 'base_rent',
    universityCode: null,
    universityMentioned: false,
    ambiguousMultiCampus: false,
    maxDistanceKm: null,
    roomTypeKeyword: null,
    onlyWithVoucher: false,
    voucherCodeMentioned: null,
    roomIds: [],
    occupantCount: 1,
    hasFloodConcern: false,
    hasDepositConcern: false,
    isUrgent: false,
    hasVoucherRejectionConcern: false,
  };

  const explicitIds = new Set();
  const pairMatch = lower.match(/(?:phòng|phong|tin|căn)\s*(?:số|so|#)?\s*(\d+)\s*(?:và|va|với|voi|,|&|-)\s*(?:phòng|phong|tin|căn)?\s*(?:số|so|#)?\s*(\d+)/);
  if (pairMatch) {
    explicitIds.add(parseInt(pairMatch[1], 10));
    explicitIds.add(parseInt(pairMatch[2], 10));
  }
  const singleMatches = lower.matchAll(/(?:phòng|phong|tin|căn)\s*(?:số|so|#)\s*(\d+)|(?:phòng|phong|tin|căn)\s+(\d+)\b/g);
  for (const m of singleMatches) {
    const id = parseInt(m[1] || m[2], 10);
    const afterIdx = (m.index || 0) + m[0].length;
    const afterText = lower.slice(afterIdx, afterIdx + 12);
    if (/^\s*(người|nguoi|bạn|ban|triệu|trieu|tr|củ|cu|m2|m²|tháng|thang|pn)\b/.test(afterText)) continue;
    if (Number.isInteger(id) && id > 0) explicitIds.add(id);
  }
  criteria.roomIds = [...explicitIds];

  const codeMatch = raw.match(/(?:mã|code|voucher)\s+([A-Za-z0-9_-]{4,30})/i);
  if (codeMatch && !/^(phòng|phong|tin|giảm|giam|ưu|uu|này|nay|đó|do|hết|het|mới|moi)$/i.test(codeMatch[1])) {
    criteria.voucherCodeMentioned = codeMatch[1].toUpperCase();
  }

  if (/ngập|mưa|lụt|ngap|mua|triều cường/i.test(lower)) criteria.hasFloodConcern = true;
  if (/cọc|lừa đảo|lừa cọc|lua dao|mat coc|chuyển tiền trước|giữ chỗ/i.test(lower)) criteria.hasDepositConcern = true;
  if (/gấp|vội|nhanh|ngay hôm nay|gap|voi/i.test(lower)) criteria.isUrgent = true;
  if (/từ chối mã|bị từ chối|không dùng được mã|hết hạn mã|mã lỗi|mã hết hạn/i.test(lower)) {
    criteria.hasVoucherRejectionConcern = true;
  }
  if (/ưu đãi|giảm giá|tháng đầu|voucher|mã giảm/i.test(lower)) {
    criteria.onlyWithVoucher = true;
  }

  if (/so sánh|so sanh|chọn phòng nào|chọn căn nào|khác nhau|đặt lên bàn cân|bảng so sánh/i.test(lower) || criteria.roomIds.length >= 2) {
    criteria.intent = 'COMPARE';
  } else if (criteria.hasVoucherRejectionConcern || criteria.voucherCodeMentioned) {
    criteria.intent = 'VOUCHER_HELP';
  } else if (criteria.hasDepositConcern && !/tìm|phòng dưới|gần/i.test(lower)) {
    criteria.intent = 'SAFETY_DEPOSIT';
  } else if (criteria.hasFloodConcern && !/tìm phòng|phòng dưới|giá/i.test(lower)) {
    criteria.intent = 'FLOOD_INFO';
  } else if (/ở ghép|o ghep|tìm bạn cùng phòng/i.test(lower)) {
    criteria.intent = 'ROOMMATE_INFO';
  } else if (criteria.roomIds.length === 1 && !/tìm/i.test(lower)) {
    criteria.intent = 'ROOM_DETAIL';
  } else if (/chi phí|tiền điện|tiền nước|tính tiền/i.test(lower) && !/tìm phòng/i.test(lower)) {
    criteria.intent = 'COST_GUIDE';
  }

  for (const rule of UNIVERSITY_KEYWORD_RULES) {
    if (rule.re.test(lower)) {
      criteria.universityCode = rule.code;
      criteria.universityMentioned = true;
      break;
    }
  }

  if (
    criteria.universityCode === 'HaUI_CS1' &&
    /\bhaui\b|đại học công nghiệp hà nội|đh công nghiệp/i.test(lower) &&
    !/cơ sở 1|cs1|nhổn|minh khai|nguyên xá/i.test(lower)
  ) {
    criteria.ambiguousMultiCampus = true;
  }

  const budget = parseVietnameseBudget(raw);
  criteria.maxBudget = budget.amount;
  criteria.budgetType = budget.budgetType;

  const kmMatch = lower.match(/(?:dưới|trong|cách|<)\s*(\d+(?:[.,]\d+)?)\s*km/);
  if (kmMatch) {
    criteria.maxDistanceKm = parseFloat(kmMatch[1].replace(',', '.'));
  } else {
    const mMatch = lower.match(/(?:dưới|trong|cách|<)\s*(\d{3,4})\s*m\b/);
    if (mMatch) criteria.maxDistanceKm = parseInt(mMatch[1], 10) / 1000;
  }

  const occMatch = lower.match(/(\d)\s*(?:người|nguoi|bạn|ban)/);
  if (occMatch) {
    const n = parseInt(occMatch[1], 10);
    if (n >= 1 && n <= 6) criteria.occupantCount = n;
  }

  if (/studio/i.test(lower)) criteria.roomTypeKeyword = 'Studio';
  else if (/chung cư mini|ccmn|chdv|căn hộ dịch vụ/i.test(lower)) criteria.roomTypeKeyword = 'Chung cư mini';
  else if (/sleepbox|ký túc xá|ktx/i.test(lower)) criteria.roomTypeKeyword = 'Sleepbox';
  else if (/gác lửng|gác xép/i.test(lower)) criteria.roomTypeKeyword = 'gác';
  else if (/khép kín|khep kin/i.test(lower)) criteria.roomTypeKeyword = 'khép kín';

  return criteria;
}

function buildComparisonTable(rooms, occupantCount = 1) {
  if (!Array.isArray(rooms) || rooms.length < 2) return null;
  const targetRooms = rooms.slice(0, 4);

  const completeRooms = targetRooms.filter((r) => !r.costCalculation?.hasMissingFees);
  let lowestMonthlyRoomId = null;
  if (completeRooms.length >= 2) {
    const sorted = [...completeRooms].sort(
      (a, b) => a.costCalculation.totals.monthlyTotal - b.costCalculation.totals.monthlyTotal
    );
    lowestMonthlyRoomId = sorted[0].MaTin;
  }

  const columns = targetRooms.map((r) => ({
    maTin: r.MaTin,
    label: `Phòng #${r.MaTin}`,
    title: r.TieuDe,
    area: r.TenKhuVuc,
    province: r.TinhThanh || 'Hà Nội',
    url: r.url || `/rooms/${r.MaTin}`,
    isLowestCompleteCost: r.MaTin === lowestMonthlyRoomId,
  }));

  const rows = [
    {
      criterion: 'Khu vực & Địa chỉ',
      values: targetRooms.map((r) => `${r.TenKhuVuc || 'Khu vực trường'}${r.TinhThanh ? ` (${r.TinhThanh})` : ''}`),
    },
    {
      criterion: 'Loại phòng & Diện tích',
      values: targetRooms.map(
        (r) => `${r.TenLoaiPhong || 'Phòng trọ'} · ${r.DienTich} m² (tối đa ${r.SoNguoiToiDa || 2} người)`
      ),
    },
    {
      criterion: 'Khoảng cách tới mốc',
      values: targetRooms.map((r) => String(r.distanceLabel || 'Chưa chọn mốc').replace(/_/g, ' ')),
    },
    {
      criterion: 'Giá thuê gốc',
      values: targetRooms.map((r) => `${formatVnd(r.GiaThue)}/tháng`),
    },
    {
      criterion: 'Tiền điện',
      values: targetRooms.map((r) => {
        const el = r.costCalculation?.components?.electric;
        if (!el || el.isMissing) return 'Chưa ghi giá';
        if (el.unit === 'MIEN_PHI') return 'Đã bao gồm';
        return `${formatVnd(el.unitPrice)}/kWh (~${formatVnd(el.amount)})`;
      }),
    },
    {
      criterion: 'Tiền nước',
      values: targetRooms.map((r) => {
        const wa = r.costCalculation?.components?.water;
        if (!wa || wa.isMissing) return 'Chưa ghi giá';
        if (wa.unit === 'MIEN_PHI') return 'Đã bao gồm';
        return `${wa.formula || formatVnd(wa.amount)} (~${formatVnd(wa.amount)})`;
      }),
    },
    {
      criterion: 'Dịch vụ & Gửi xe',
      values: targetRooms.map((r) => {
        const sv = r.costCalculation?.components?.service;
        const pk = r.costCalculation?.components?.parking;
        const svText = !sv || sv.isMissing ? 'DV: chưa ghi' : sv.amount === 0 ? 'DV: 0 đ' : `DV: ${formatVnd(sv.amount)}`;
        const pkText = !pk || pk.isMissing ? 'Xe: chưa ghi' : pk.amount === 0 ? 'Xe: miễn phí' : `Xe: ${formatVnd(pk.amount)}`;
        return `${svText} · ${pkText}`;
      }),
    },
    {
      criterion: `Tổng ước tính / tháng (${occupantCount} người)`,
      highlight: true,
      values: targetRooms.map((r) => {
        if (r.costCalculation?.hasMissingFees) {
          return `Chưa chốt tổng (thiếu: ${r.costCalculation.missingFees.join(', ')})`;
        }
        return `~${formatVnd(r.costCalculation?.totals?.monthlyTotal)}`;
      }),
    },
    {
      criterion: 'Tiền cọc & Kỳ thanh toán',
      values: targetRooms.map(
        (r) => `${r.TienCoc != null ? formatVnd(r.TienCoc) : 'Chưa ghi cọc'} · ${r.KyThanhToan || 'Đóng 1 tháng, cọc 1 tháng'}`
      ),
    },
    {
      criterion: 'Ưu đãi tháng đầu',
      values: targetRooms.map((r) =>
        r.bestVoucher
          ? `Giảm ${formatVnd(r.bestVoucher.discountAmount)} (còn ${formatVnd(r.bestVoucher.firstMonthRentAfterDiscount)})`
          : 'Không có ưu đãi'
      ),
    },
    {
      criterion: 'Nội thất & Giờ mở cổng',
      values: targetRooms.map(
        (r) => `${r.NoiThatBanGiao || 'Cơ bản'} · ${r.GioMoCong || (r.GioGiacTuDo ? 'Tự do 24/7' : 'Có giờ đóng cổng')}`
      ),
    },
  ];

  return {
    occupantCount,
    lowestMonthlyRoomId,
    comparePageUrl: `/compare?ids=${targetRooms.map((r) => r.MaTin).join(',')}`,
    columns,
    rows,
  };
}

// Truy vấn phòng trọ và trường đại học thực tế từ SQL Server
async function queryDatabaseForAI(criteria, rawMessage = '') {
  const pool = await getPool();

  let targetUni = null;
  if (criteria.universityCode) {
    const uniRes = await pool
      .request()
      .input('code', sql.VarChar, criteria.universityCode)
      .query('SELECT * FROM TRUONGDAIHOC WHERE MaVietTat = @code');
    targetUni = uniRes.recordset[0] || null;
  }

  if (!targetUni && rawMessage) {
    const allUnisRes = await pool.request().query('SELECT * FROM TRUONGDAIHOC WHERE TrangThaiHienThi = 1');
    const lowerMsg = rawMessage.toLowerCase();
    for (const u of allUnisRes.recordset) {
      const codeLow = String(u.MaVietTat || '').toLowerCase();
      const nameLow = String(u.TenTruong || '').toLowerCase();
      if ((codeLow.length >= 3 && lowerMsg.includes(codeLow)) || (nameLow.length >= 8 && lowerMsg.includes(nameLow))) {
        targetUni = u;
        criteria.universityCode = u.MaVietTat;
        criteria.universityMentioned = true;
        break;
      }
    }
  }

  if (!targetUni) {
    const defUni = await pool.request().query("SELECT TOP 1 * FROM TRUONGDAIHOC WHERE MaVietTat = 'HaUI_CS1'");
    targetUni = defUni.recordset[0] || null;
  }

  const floodRes = await pool.request().query('SELECT * FROM KHUYENVUNGNGAP WHERE KichHoat = 1');
  const floodPoints = floodRes.recordset;

  const kbRes = await pool.request().query('SELECT ChuDe, TieuDe, NoiDung, TuKhoa FROM KHOTRITHUC WHERE KichHoat = 1');
  const knowledgeDocs = kbRes.recordset;

  if (targetUni && targetUni.NoiTruBatBuoc && criteria.roomIds.length === 0) {
    return {
      targetUni,
      boardingOnly: true,
      boardingNotice:
        targetUni.GhiChuNoiTru ||
        `${targetUni.TenTruong} thuộc khối Quân đội / Công an quy định học viên ở nội trú tập trung 100% trong doanh trại nhà trường, nên không phát sinh phòng trọ thuê bên ngoài.`,
      rooms: [],
      comparisonTable: null,
      missingRoomIds: [],
      floodPoints,
      knowledgeDocs,
      voucherLookup: null,
    };
  }

  let voucherLookup = null;
  if (criteria.voucherCodeMentioned) {
    const vRes = await pool
      .request()
      .input('code', sql.VarChar, criteria.voucherCodeMentioned)
      .query('SELECT * FROM CHUONGTRINHUUDAI WHERE UPPER(MaCode) = @code');
    if (vRes.recordset.length === 0) {
      voucherLookup = { found: false, code: criteria.voucherCodeMentioned, reason: 'Không tìm thấy mã ưu đãi này trong hệ thống.' };
    } else {
      const c = vRes.recordset[0];
      const now = new Date();
      let statusReason = 'Đang hoạt động';
      if (c.TrangThai === 'TAM_DUNG') statusReason = `Đang tạm dừng (${c.LyDoQuanTri || 'theo quản trị'}).`;
      else if (c.TrangThai !== 'DANG_HOAT_DONG') statusReason = `Chưa công bố hoặc đã kết thúc (${c.TrangThai}).`;
      else if (new Date(c.KetThucLuc) <= now) statusReason = 'Chương trình đã hết hạn áp dụng.';
      else if (c.SoSuatDaGiu >= c.TongSoSuat) statusReason = 'Chương trình đã hết số lượng mã.';

      voucherLookup = {
        found: true,
        code: c.MaCode,
        tenUuDai: c.TenUuDai,
        trangThai: c.TrangThai,
        remainingSlots: Math.max(0, c.TongSoSuat - c.SoSuatDaGiu),
        ketThucLuc: c.KetThucLuc,
        reason: statusReason,
      };
    }
  }

  let missingRoomIds = [];
  let candidateRows = [];

  if (criteria.roomIds.length > 0) {
    const reqSql = pool.request();
    const ph = criteria.roomIds.map((id, i) => {
      reqSql.input(`id${i}`, sql.Int, id);
      return `@id${i}`;
    });
    const resRooms = await reqSql.query(`
      SELECT t.*, lp.TenLoaiPhong, kv.TenKhuVuc, kv.TinhThanh, COALESCE(kv.Mien, 'BAC') AS Mien,
             u.HoTen AS TenChuTro, ct.DaXacMinh AS ChuTroXacMinh,
             (SELECT TOP 1 DuongDan FROM HINHANHTIN WHERE MaTin = t.MaTin ORDER BY LaAnhChinh DESC, ThuTu ASC) AS AnhChinh
      FROM TINDANG t
      LEFT JOIN LOAIPHONG lp ON t.MaLoaiPhong = lp.MaLoaiPhong
      LEFT JOIN KHUVUC kv ON t.MaKhuVuc = kv.MaKhuVuc
      LEFT JOIN NGUOIDUNG u ON t.MaChutro = u.MaNguoiDung
      LEFT JOIN CHUTRO ct ON t.MaChutro = ct.MaNguoiDung
      WHERE t.MaTin IN (${ph.join(',')})
    `);

    const byId = {};
    resRooms.recordset.forEach((r) => {
      byId[r.MaTin] = r;
    });
    for (const id of criteria.roomIds) {
      const r = byId[id];
      const now = new Date();
      const isPub = r && r.TrangThai === 'DA_DUYET' && r.PhongTrong && (!r.NgayHetHan || new Date(r.NgayHetHan) > now);
      if (!isPub) {
        missingRoomIds.push({
          maTin: id,
          reason: !r ? 'Không tồn tại trong hệ thống' : getListingAvailabilityStatus(r).label,
        });
      } else {
        candidateRows.push(r);
      }
    }
  } else {
    const reqSql = pool.request();
    let where = `WHERE ${publicListingSqlCondition('t')}`;

    if (criteria.maxBudget && criteria.budgetType === 'base_rent') {
      where += ' AND t.GiaThue <= @maxBudget';
      reqSql.input('maxBudget', sql.Decimal(12, 2), criteria.maxBudget);
    }
    if (criteria.roomTypeKeyword) {
      where += ' AND (lp.TenLoaiPhong LIKE @rt OR t.TieuDe LIKE @rt OR t.NoiThatBanGiao LIKE @rt)';
      reqSql.input('rt', sql.NVarChar, `%${criteria.roomTypeKeyword}%`);
    }

    const resRooms = await reqSql.query(`
      SELECT t.*, lp.TenLoaiPhong, kv.TenKhuVuc, kv.TinhThanh, COALESCE(kv.Mien, 'BAC') AS Mien,
             u.HoTen AS TenChuTro, ct.DaXacMinh AS ChuTroXacMinh,
             (SELECT TOP 1 DuongDan FROM HINHANHTIN WHERE MaTin = t.MaTin ORDER BY LaAnhChinh DESC, ThuTu ASC) AS AnhChinh
      FROM TINDANG t
      LEFT JOIN LOAIPHONG lp ON t.MaLoaiPhong = lp.MaLoaiPhong
      LEFT JOIN KHUVUC kv ON t.MaKhuVuc = kv.MaKhuVuc
      LEFT JOIN NGUOIDUNG u ON t.MaChutro = u.MaNguoiDung
      LEFT JOIN CHUTRO ct ON t.MaChutro = ct.MaNguoiDung
      ${where}
    `);
    candidateRows = resRooms.recordset;
  }

  const roomMap = {};
  candidateRows.forEach((r) => {
    roomMap[r.MaTin] = r;
  });
  const vouchersByRoom = await getActiveVouchersByRoomIds(pool, roomMap);

  let enrichedRooms = candidateRows.map((r) => {
    const bestVoucher = (vouchersByRoom[r.MaTin] || [])[0] || null;
    const distKm = targetUni ? calculateDistanceKm(r.ViDo, r.KinhDo, targetUni.ViDo, targetUni.KinhDo) : null;
    const costCalculation = calculateMonthlyCost(r, {
      occupantCount: criteria.occupantCount || 1,
      vehicleCount: 1,
      voucher: bestVoucher
        ? { LoaiGiam: bestVoucher.loaiGiam, GiaTriGiam: bestVoucher.giaTriGiam, GiamToiDa: bestVoucher.giamToiDa }
        : null,
    });
    const floodAssessment = assessFloodRecordsNearby(r.ViDo, r.KinhDo, targetUni?.ViDo, targetUni?.KinhDo, floodPoints);

    return {
      MaTin: r.MaTin,
      TieuDe: r.TieuDe,
      DiaChiChiTiet: r.DiaChiChiTiet,
      TenKhuVuc: r.TenKhuVuc,
      TinhThanh: r.TinhThanh || 'Hà Nội',
      Mien: r.Mien || 'BAC',
      TenLoaiPhong: r.TenLoaiPhong,
      DienTich: r.DienTich,
      SoNguoiToiDa: r.SoNguoiToiDa,
      GioGiacTuDo: Boolean(r.GioGiacTuDo),
      KyThanhToan: r.KyThanhToan || 'Đóng 1 tháng, cọc 1 tháng',
      NoiThatBanGiao: r.NoiThatBanGiao || null,
      GioMoCong: r.GioMoCong || null,
      GiaThue: Math.round(Number(r.GiaThue)),
      TienCoc: r.TienCoc !== null && r.TienCoc !== undefined ? Math.round(Number(r.TienCoc)) : null,
      thumbnail: r.AnhChinh || null,
      ChuTroXacMinh: Boolean(r.ChuTroXacMinh),
      distanceKm: distKm,
      distanceLabel: formatStraightLineDistance(distKm, (targetUni?.MaVietTat || 'trường').replace(/_/g, ' ')),
      costCalculation,
      bestVoucher,
      floodAssessment,
      url: `/rooms/${r.MaTin}`,
    };
  });

  if (criteria.roomIds.length === 0) {
    if (criteria.universityMentioned && targetUni) {
      const maxD = criteria.maxDistanceKm || 6;
      const nearCampus = enrichedRooms.filter((r) => r.distanceKm !== null && r.distanceKm <= maxD);
      if (nearCampus.length > 0) {
        enrichedRooms = nearCampus;
      } else {
        enrichedRooms = enrichedRooms.filter((r) => r.TinhThanh === targetUni.TinhThanh);
      }
    } else if (criteria.maxDistanceKm && targetUni) {
      enrichedRooms = enrichedRooms.filter((r) => r.distanceKm !== null && r.distanceKm <= criteria.maxDistanceKm);
    }

    if (criteria.maxBudget && criteria.budgetType === 'total_with_fees') {
      enrichedRooms = enrichedRooms.filter(
        (r) => !r.costCalculation.hasMissingFees && r.costCalculation.totals.monthlyTotal <= criteria.maxBudget
      );
    }

    if (criteria.onlyWithVoucher && !criteria.hasVoucherRejectionConcern) {
      const withV = enrichedRooms.filter((r) => Boolean(r.bestVoucher));
      if (withV.length > 0) enrichedRooms = withV;
    }

    enrichedRooms.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
    enrichedRooms = enrichedRooms.slice(0, criteria.intent === 'COMPARE' ? 4 : 5);
  }

  const comparisonTable =
    criteria.intent === 'COMPARE' && enrichedRooms.length >= 2
      ? buildComparisonTable(enrichedRooms, criteria.occupantCount || 1)
      : null;

  return {
    targetUni,
    boardingOnly: false,
    boardingNotice: null,
    rooms: enrichedRooms,
    comparisonTable,
    missingRoomIds,
    floodPoints,
    knowledgeDocs,
    voucherLookup,
  };
}

// Tạo câu trả lời và bảng so sánh chi phí khi chưa gắn khóa Gemini
function buildDeterministicReply(criteria, dbData, degradedNotice = null) {
  const parts = [];
  if (degradedNotice) parts.push(degradedNotice);

  if (dbData.boardingOnly && dbData.targetUni) {
    parts.push(
      `Chào bạn nhé! Với ${dbData.targetUni.TenTruong} (${dbData.targetUni.CoSo}), ${dbData.boardingNotice} Nếu bạn tìm chỗ ở ngắn ngày cho người thân lên thăm hoặc học hệ dân sự trường lân cận tại ${dbData.targetUni.TinhThanh}, bạn chọn sang trường dân sự gần đó trong bộ lọc 3 miền là sẽ thấy ngay các phòng đang trống nha!`
    );
    return parts.join('\n\n');
  }

  if (criteria.hasDepositConcern) {
    parts.push(
      'Đi tìm trọ sợ nhất là vướng cọc ảo nên bạn cẩn thận vậy là rất chuẩn. Nguyên tắc bất di bất dịch là không chuyển khoản giữ chỗ hay phí xem phòng qua mạng trước khi đến tận nơi. Khi xem ưng ý, bạn đối chiếu CCCD chủ nhà, chụp công tơ điện nước đầu kỳ rồi mới ký hợp đồng nhé.'
    );
    if (criteria.intent === 'SAFETY_DEPOSIT') return parts.join('\n\n');
  }

  if (criteria.intent === 'VOUCHER_HELP') {
    if (dbData.voucherLookup) {
      const v = dbData.voucherLookup;
      if (!v.found) {
        parts.push(`Mình vừa tra thì không thấy mã "${v.code}" trên hệ thống. Bạn kiểm tra lại ký tự mã hoặc mở trực tiếp trang chi tiết phòng để lấy đúng mã đang mở nhé!`);
      } else {
        parts.push(
          `Mình kiểm tra mã ${v.code} (${v.tenUuDai}) giúp bạn rồi: hiện trạng thái là "${v.reason}". Nếu mã đã hết số lượng hoặc tạm dừng, bạn vẫn đặt lịch qua xem phòng theo giá niêm yết bình thường được nha.`
        );
      }
    } else {
      parts.push(
        'Mã giảm tiền thuê tháng đầu thường không áp dụng được khi đã hết hạn, hết số lượng phát hành, hoặc tài khoản của bạn đã lưu một mã trong cùng đợt đó rồi. Bạn ghé mục Mã giảm giá để kiểm tra lại nhé!'
      );
    }
    return parts.join('\n\n');
  }

  if (criteria.intent === 'FLOOD_INFO') {
    if (!dbData.floodPoints || dbData.floodPoints.length === 0) {
      parts.push('Hiện hệ thống chưa có ghi nhận điểm đọng nước nào ở khu vực bạn hỏi.');
    } else {
      parts.push('Mình gửi bạn các đoạn đường từng có phản ánh đọng nước khi mưa lớn để bạn tiện né giờ cao điểm:');
      dbData.floodPoints.slice(0, 4).forEach((fp) => {
        parts.push(`• ${fp.TenDiemNgap} (${fp.MucDoNgap}): ${fp.MoTa || 'Từng ghi nhận đọng nước'} · Nguồn: ${fp.NguonDuLieu || 'Cộng đồng sinh viên'}.`);
      });
      parts.push('Đây là lịch sử ghi nhận từ các trận mưa trước, bạn mở thêm mục Bản đồ để xem vị trí cụ thể so với cổng trường nhé.');
    }
    return parts.join('\n');
  }

  if (dbData.missingRoomIds.length > 0 && dbData.rooms.length === 0) {
    const missingText = dbData.missingRoomIds.map((m) => `Phòng #${m.maTin} (${m.reason})`).join(', ');
    parts.push(`Mình vừa kiểm tra thì hiện không mở công khai tin: ${missingText}. Có thể chủ nhà vừa cho thuê xong hoặc tin đã hết hạn, bạn thử xem các phòng đang còn trống khác nhé!`);
    return parts.join('\n\n');
  }

  if (criteria.intent === 'COMPARE') {
    if (dbData.missingRoomIds.length > 0) {
      parts.push(
        `Lưu ý nhỏ: ${dbData.missingRoomIds.map((m) => `Phòng #${m.maTin} (${m.reason})`).join(', ')} nên mình chỉ đưa các phòng đang mở vào bảng nhé.`
      );
    }
    if (dbData.rooms.length >= 2 && dbData.comparisonTable) {
      const names = dbData.rooms.slice(0, 4).map((r) => `Phòng #${r.MaTin}`).join(', ');
      let summary = `Mình lập sẵn bảng đối chiếu từng khoản giữa ${names} (tính cho ${criteria.occupantCount} người ở) ngay bên dưới để bạn nhìn một lượt là rõ chênh lệch.`;
      if (dbData.comparisonTable.lowestMonthlyRoomId) {
        const cheapest = dbData.rooms.find((r) => r.MaTin === dbData.comparisonTable.lowestMonthlyRoomId);
        if (cheapest) {
          summary += ` Tính đủ cả điện nước và phí cố định thì Phòng #${cheapest.MaTin} đang nhẹ chi phí hàng tháng nhất (~${formatVnd(cheapest.costCalculation.totals.monthlyTotal)}/tháng).`;
        }
      }
      if (dbData.rooms.some((r) => r.costCalculation.hasMissingFees)) {
        summary += ' Có phòng chưa ghi đủ đơn giá phụ phí nên mình đánh dấu riêng trong bảng, không xếp chung vào mức rẻ nhất để tránh bạn nhầm ngân sách.';
      }
      parts.push(summary);
      return parts.join('\n\n');
    }
    if (dbData.rooms.length === 1) {
      parts.push(`Hiện chỉ có Phòng #${dbData.rooms[0].MaTin} đang còn trống công khai. Bạn nói thêm mã một phòng nữa (ví dụ "so sánh phòng 1 và 3") để mình kẻ bảng đối chiếu cho bạn nhé!`);
      return parts.join('\n\n');
    }
  }

  if (dbData.rooms.length > 0) {
    const campusText = dbData.targetUni
      ? `${dbData.targetUni.TenTruong} (${dbData.targetUni.CoSo} · ${dbData.targetUni.TinhThanh || 'Hà Nội'})`
      : 'khu vực bạn tìm';
    const multiNote = criteria.ambiguousMultiCampus
      ? ' (mình đang lấy mốc Cơ sở 1 Nhổn; nếu bạn học Cơ sở 2 Tây Tựu cứ nhắn mình đổi mốc nhé)'
      : '';
    const budgetDesc = criteria.maxBudget
      ? criteria.budgetType === 'total_with_fees'
        ? ` với tổng chi phí cả điện nước tầm ${formatVnd(criteria.maxBudget)} quay đầu`
        : ` với giá thuê gốc từ ${formatVnd(criteria.maxBudget)} trở xuống`
      : '';

    if (criteria.intent === 'ROOM_DETAIL' && dbData.rooms.length === 1) {
      const r = dbData.rooms[0];
      const totalLine = r.costCalculation.hasMissingFees
        ? `còn thiếu đơn giá ${r.costCalculation.missingFees.join(', ')} nên cần hỏi kỹ chủ nhà`
        : `tổng sinh hoạt ước tính 1 người khoảng ~${formatVnd(r.costCalculation.totals.monthlyTotal)}/tháng (chưa tính tiền cọc ${formatVnd(r.TienCoc)} đặt riêng)`;
      const voucherLine = r.bestVoucher
        ? ` Phòng này đang có mã giảm ${formatVnd(r.bestVoucher.discountAmount)} tiền thuê tháng đầu khi ký trực tiếp.`
        : '';
      parts.push(
        `Phòng #${r.MaTin} (${r.TieuDe}) ở ${r.TenKhuVuc}, ${r.TinhThanh} hiện đang còn trống nhé! Giá thuê gốc là ${formatVnd(r.GiaThue)}/tháng cho diện tích ${r.DienTich} m², ${totalLine}.${voucherLine} Bạn bấm vào thẻ phòng bên dưới để xem ảnh thật và đặt lịch hẹn chủ nhà nha.`
      );
      return parts.join('\n\n');
    }

    parts.push(
      `Mình lọc được ${dbData.rooms.length} phòng đang còn trống quanh ${campusText}${multiNote}${budgetDesc}. Bạn xem nhanh thông tin từng căn bên dưới nhé:`
    );

    dbData.rooms.slice(0, criteria.isUrgent ? 3 : 5).forEach((r) => {
      const missingText = r.costCalculation.hasMissingFees
        ? ` · Cần hỏi thêm: ${r.costCalculation.missingFees.join(', ')}`
        : ` · Tổng ước tính tháng: ~${formatVnd(r.costCalculation.totals.monthlyTotal)}`;
      const voucherText = r.bestVoucher ? ` · Giảm ${formatVnd(r.bestVoucher.discountAmount)} tháng đầu` : '';
      parts.push(
        `• Phòng #${r.MaTin} (${r.TenKhuVuc}): thuê ${formatVnd(r.GiaThue)}/tháng · ${r.DienTich} m² · ${r.distanceLabel}${missingText}${voucherText}`
      );
    });

    parts.push('Bạn ưng khoảng 2-3 căn nào trong số này thì nhắn mình kiểu "so sánh phòng 1 và 2", mình kẻ bảng đặt từng khoản cạnh nhau cho dễ chọn!');
  } else {
    const campusLabel = dbData.targetUni ? `${dbData.targetUni.TenTruong} (${dbData.targetUni.CoSo})` : 'khu vực này';
    parts.push(
      `Tiếc quá, hiện quanh ${campusLabel} chưa có phòng trống nào khớp sát điều kiện bạn vừa đưa ra (nhất là mức trần ngân sách hoặc bán kính). Bạn thử nới thêm khoảng 300-500k hoặc mở rộng bán kính thêm một chút xem sao nhé?`
    );
  }

  return parts.join('\n');
}

// Đối chiếu mã phòng để tránh sai lệch thông tin
function verifyGroundedReply(replyText, allowedRooms, missingRoomIds = []) {
  if (!replyText || typeof replyText !== 'string') return false;
  const allowedIds = new Set((allowedRooms || []).map((r) => Number(r.MaTin)));
  for (const m of missingRoomIds || []) {
    const mid = typeof m === 'object' ? Number(m.maTin) : Number(m);
    if (Number.isInteger(mid)) allowedIds.add(mid);
  }

  const linkMatches = [...replyText.matchAll(/\/rooms\/(\d+)/g)];
  for (const m of linkMatches) {
    if (!allowedIds.has(parseInt(m[1], 10))) return false;
  }

  const hashMatches = [...replyText.matchAll(/(?:Phòng|Tin)\s*#(\d+)/gi)];
  for (const m of hashMatches) {
    if (!allowedIds.has(parseInt(m[1], 10))) return false;
  }

  return true;
}

function buildSystemPrompt(criteria, dbData) {
  const compactRooms = dbData.rooms.map((r) => ({
    id: r.MaTin,
    title: r.TieuDe,
    area: r.TenKhuVuc,
    province: r.TinhThanh,
    region: r.Mien,
    rentVnd: r.GiaThue,
    depositVnd: r.TienCoc,
    paymentCycle: r.KyThanhToan,
    furniture: r.NoiThatBanGiao,
    gateHours: r.GioMoCong,
    areaM2: r.DienTich,
    distance: r.distanceLabel,
    estimatedMonthlyTotalVnd: r.costCalculation.hasMissingFees ? null : r.costCalculation.totals.monthlyTotal,
    missingFees: r.costCalculation.missingFees,
    voucher: r.bestVoucher
      ? {
          code: r.bestVoucher.maCode,
          discountVnd: r.bestVoucher.discountAmount,
          firstMonthRentVnd: r.bestVoucher.firstMonthRentAfterDiscount,
        }
      : null,
    url: r.url,
  }));

  const contextPayload = {
    parsedFilters: {
      intent: criteria.intent,
      maxBudgetVnd: criteria.maxBudget,
      budgetType: criteria.budgetType,
      campus: dbData.targetUni
        ? `${dbData.targetUni.TenTruong} (${dbData.targetUni.CoSo} - ${dbData.targetUni.TinhThanh})`
        : null,
      boardingOnlySchool: Boolean(dbData.boardingOnly),
      boardingNotice: dbData.boardingNotice || null,
      hasComparisonTableRenderedByUI: Boolean(dbData.comparisonTable),
      occupantCount: criteria.occupantCount,
    },
    rooms: compactRooms,
    missingRoomIds: dbData.missingRoomIds,
    voucherLookup: dbData.voucherLookup,
    knowledgeBase: (dbData.knowledgeDocs || []).slice(0, 5).map((k) => ({
      topic: k.ChuDe,
      title: k.TieuDe,
      content: k.NoiDung,
    })),
    floodPoints: (dbData.floodPoints || []).slice(0, 4).map((f) => ({
      name: f.TenDiemNgap,
      level: f.MucDoNgap,
      note: f.MoTa,
    })),
  };

  const fewShotText = FEW_SHOT_TRAINING_DIALOGUES.map(
    (ex, idx) => `Ví dụ ${idx + 1}:\nKhách: ${ex.user}\nTư vấn viên: ${ex.assistant}`
  ).join('\n\n');

  return [
    CHATBOT_PERSONA_AND_TONE,
    '',
    'MẪU CÁCH TRẢ LỜI TỰ NHIÊN (THAM KHẢO GIỌNG VĂN, KHÔNG LẤY SỐ LIỆU CỦA VÍ DỤ):',
    fewShotText,
    '',
    'DỮ_LIỆU_HỆ_THỐNG (CHỈ SỬ DỤNG ĐÚNG DỮ LIỆU NÀY):',
    JSON.stringify(contextPayload),
  ].join('\n');
}

module.exports = {
  parseVietnameseBudget,
  parseUserQuery,
  buildComparisonTable,
  queryDatabaseForAI,
  buildDeterministicReply,
  buildSystemPrompt,
  verifyGroundedReply,
};

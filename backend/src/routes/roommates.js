const express = require('express');
const { getPool, sql } = require('../config/db');
const { authenticateToken, optionalAuth } = require('../middleware/auth');
const { calculateRoommateMatch } = require('../utils/matchingService');

const router = express.Router();

/**
 * Helper: Returns Set of peer user IDs with whom currentUser has an ACCEPTED roommate connection.
 */
async function getAcceptedPeerIds(pool, userId) {
  if (!userId) return new Set();
  const res = await pool
    .request()
    .input('uid', sql.Int, userId)
    .query(`
      SELECT NguoiGui, NguoiNhan
      FROM LOIMOIKETNOI
      WHERE TrangThai = 'DA_DONG_Y' AND (NguoiGui = @uid OR NguoiNhan = @uid)
    `);
  const peers = new Set();
  for (const r of res.recordset) {
    peers.add(r.NguoiGui === userId ? r.NguoiNhan : r.NguoiGui);
  }
  return peers;
}

/**
 * 1. GET /api/roommates/profile/my
 */
router.get('/profile/my', authenticateToken, async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool
      .request()
      .input('uid', sql.Int, req.user.userId)
      .query('SELECT * FROM HOSOOGHEP WHERE MaNguoiDung = @uid');

    return res.json({
      success: true,
      profile: result.recordset[0] || null,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa tải được hồ sơ ở ghép.' });
  }
});

/**
 * 2. POST /api/roommates/profile
 */
router.post('/profile', authenticateToken, async (req, res) => {
  try {
    const {
      khuVucMongMuon,
      nganSachToiDa,
      ngayChuyenDen,
      gioiThieu,
      gioNgu,
      thoiQuenNauAn,
      mucDoGonGang,
      hutThuoc,
      nuoiThuCung,
      tiepKhach,
      chiaSeThongTin,
      trangThaiHoatDong,
    } = req.body;

    if (!khuVucMongMuon || !nganSachToiDa || Number(nganSachToiDa) <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng nhập khu vực mong muốn và ngân sách tối đa hợp lệ.',
      });
    }

    const pool = await getPool();
    const uid = req.user.userId;

    const existing = await pool
      .request()
      .input('uid', sql.Int, uid)
      .query('SELECT MaHoSo FROM HOSOOGHEP WHERE MaNguoiDung = @uid');

    if (existing.recordset.length > 0) {
      await pool
        .request()
        .input('uid', sql.Int, uid)
        .input('khuVuc', sql.NVarChar, khuVucMongMuon)
        .input('nganSach', sql.Decimal(12, 2), Number(nganSachToiDa))
        .input('ngayChuyen', sql.Date, ngayChuyenDen || null)
        .input('gioiThieu', sql.NVarChar, gioiThieu || '')
        .input('gioNgu', sql.NVarChar, gioNgu || '23:30 - 07:00')
        .input('nauAn', sql.VarChar, thoiQuenNauAn || 'THINH_THOANG')
        .input('gonGang', sql.Int, parseInt(mucDoGonGang, 10) || 4)
        .input('hutThuoc', sql.Bit, hutThuoc ? 1 : 0)
        .input('thuCung', sql.Bit, nuoiThuCung ? 1 : 0)
        .input('tiepKhach', sql.Bit, tiepKhach ? 1 : 0)
        .input('chiaSe', sql.Bit, chiaSeThongTin !== undefined ? (chiaSeThongTin ? 1 : 0) : 1)
        .input('hoatDong', sql.Bit, trangThaiHoatDong !== undefined ? (trangThaiHoatDong ? 1 : 0) : 1)
        .query(`
          UPDATE HOSOOGHEP
          SET KhuVucMongMuon = @khuVuc, NganSachToiDa = @nganSach, NgayChuyenDen = @ngayChuyen,
              GioiThieu = @gioiThieu, GioNgu = @gioNgu, ThoiQuenNauAn = @nauAn,
              MucDoGonGang = @gonGang, HutThuoc = @hutThuoc, NuoiThuCung = @thuCung,
              TiepKhach = @tiepKhach, ChiaSeThongTin = @chiaSe, TrangThaiHoatDong = @hoatDong,
              NgayCapNhat = GETDATE()
          WHERE MaNguoiDung = @uid
        `);
      return res.json({ success: true, message: 'Đã cập nhật hồ sơ tìm người ở ghép.' });
    }

    await pool
      .request()
      .input('uid', sql.Int, uid)
      .input('khuVuc', sql.NVarChar, khuVucMongMuon)
      .input('nganSach', sql.Decimal(12, 2), Number(nganSachToiDa))
      .input('ngayChuyen', sql.Date, ngayChuyenDen || null)
      .input('gioiThieu', sql.NVarChar, gioiThieu || '')
      .input('gioNgu', sql.NVarChar, gioNgu || '23:30 - 07:00')
      .input('nauAn', sql.VarChar, thoiQuenNauAn || 'THINH_THOANG')
      .input('gonGang', sql.Int, parseInt(mucDoGonGang, 10) || 4)
      .input('hutThuoc', sql.Bit, hutThuoc ? 1 : 0)
      .input('thuCung', sql.Bit, nuoiThuCung ? 1 : 0)
      .input('tiepKhach', sql.Bit, tiepKhach ? 1 : 0)
      .input('chiaSe', sql.Bit, chiaSeThongTin !== undefined ? (chiaSeThongTin ? 1 : 0) : 1)
      .query(`
        INSERT INTO HOSOOGHEP (
          MaNguoiDung, KhuVucMongMuon, NganSachToiDa, NgayChuyenDen,
          GioiThieu, GioNgu, ThoiQuenNauAn, MucDoGonGang,
          HutThuoc, NuoiThuCung, TiepKhach, ChiaSeThongTin, TrangThaiHoatDong
        )
        VALUES (
          @uid, @khuVuc, @nganSach, @ngayChuyen,
          @gioiThieu, @gioNgu, @nauAn, @gonGang,
          @hutThuoc, @thuCung, @tiepKhach, @chiaSe, 1
        )
      `);

    return res.status(201).json({ success: true, message: 'Đã tạo hồ sơ tìm người ở ghép.' });
  } catch (err) {
    console.error('[Roommate Profile Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa lưu được hồ sơ ở ghép.' });
  }
});

router.get('/matches', optionalAuth, async (req, res) => {
  try {
    const pool = await getPool();
    const currentUserId = req.user ? req.user.userId : null;

    let myProfile = null;
    if (currentUserId) {
      const myRes = await pool
        .request()
        .input('uid', sql.Int, currentUserId)
        .query('SELECT * FROM HOSOOGHEP WHERE MaNguoiDung = @uid');
      myProfile = myRes.recordset[0] || null;
    }

    const acceptedPeers = await getAcceptedPeerIds(pool, currentUserId);

    const candRes = await pool
      .request()
      .input('uid', sql.Int, currentUserId || 0)
      .query(`
        SELECT h.MaHoSo, h.MaNguoiDung, h.KhuVucMongMuon, h.NganSachToiDa, h.NgayChuyenDen,
               h.GioiThieu, h.GioNgu, h.ThoiQuenNauAn, h.MucDoGonGang, h.HutThuoc,
               h.NuoiThuCung, h.TiepKhach, h.ChiaSeThongTin, h.TrangThaiHoatDong,
               u.HoTen, u.Email, u.SoDienThoai, u.AnhDaiDien,
               sv.TruongHoc, sv.NganhHoc, sv.NamHoc
        FROM HOSOOGHEP h
        JOIN NGUOIDUNG u ON h.MaNguoiDung = u.MaNguoiDung
        LEFT JOIN SINHVIEN sv ON u.MaNguoiDung = sv.MaNguoiDung
        WHERE h.TrangThaiHoatDong = 1 AND u.TrangThai = 'HOAT_DONG' AND h.MaNguoiDung <> @uid
      `);

    const cfgRes = await pool.request().query(`
      SELECT MaCauHinh, GiaTri FROM CAUHINHHETHONG WHERE MaCauHinh LIKE 'WEIGHT_ROOMMATE_%'
    `);
    const cfg = {};
    cfgRes.recordset.forEach((r) => {
      cfg[r.MaCauHinh] = parseFloat(r.GiaTri) / 100;
    });

    const weights = {
      budget: cfg.WEIGHT_ROOMMATE_BUDGET || 0.25,
      location: cfg.WEIGHT_ROOMMATE_LOCATION || 0.2,
      schedule: cfg.WEIGHT_ROOMMATE_SCHEDULE || 0.2,
      cleanliness: cfg.WEIGHT_ROOMMATE_CLEANLINESS || 0.15,
      smoking: cfg.WEIGHT_ROOMMATE_SMOKING || 0.1,
      lifestyle: cfg.WEIGHT_ROOMMATE_OTHERS || 0.1,
    };

    const matches = candRes.recordset.map((cand) => {
      const isConnected = acceptedPeers.has(cand.MaNguoiDung);
      const canSeeContact = Boolean(isConnected && cand.ChiaSeThongTin);

      // Strip sensitive contact details unless both agreed AND privacy allows
      const { Email, SoDienThoai, ...publicCand } = cand;

      let matchInfo = {
        matchScore: null,
        scoreBasis: 'Chưa có hồ sơ của bạn để đối chiếu tiêu chí',
        isCompatible: null,
        explanations: [
          {
            criterion: 'Tiêu chí đã khai',
            status: 'CHAM_NHAN',
            detail: `Ngân sách tối đa ${Number(cand.NganSachToiDa).toLocaleString('vi-VN')} đ/tháng · Giờ ngủ ${cand.GioNgu || 'chưa ghi'} · ${cand.HutThuoc ? 'Có hút thuốc' : 'Không hút thuốc'}.`,
          },
        ],
      };

      if (myProfile) {
        const computed = calculateRoommateMatch(myProfile, cand, weights);
        matchInfo = {
          ...computed,
          scoreBasis: 'Tính từ các tiêu chí hai bạn tự khai (ngân sách, khu vực, giờ ngủ, gọn gàng, lối sống)',
        };
      }

      return {
        ...publicCand,
        isConnected,
        contactShared: canSeeContact,
        Email: canSeeContact ? Email : null,
        SoDienThoai: canSeeContact ? SoDienThoai : null,
        contactNote: canSeeContact
          ? 'Đã mở liên hệ sau khi hai bên đồng ý kết nối'
          : 'Số điện thoại và email chỉ hiển thị sau khi hai bên đồng ý kết nối và bật chia sẻ liên hệ.',
        ...matchInfo,
      };
    });

    matches.sort((a, b) => (b.matchScore ?? -1) - (a.matchScore ?? -1));

    return res.json({
      success: true,
      hasOwnProfile: Boolean(myProfile),
      matches,
    });
  } catch (err) {
    console.error('[Roommates Matches Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa tải được danh sách tìm người ở ghép.' });
  }
});

/**
 * 4. POST /api/roommates/invitations
 */
router.post('/invitations', authenticateToken, async (req, res) => {
  try {
    const receiverId = parseInt(req.body.receiverId, 10);
    const loiNhan = String(req.body.loiNhan || '').trim();
    const senderId = req.user.userId;

    if (!Number.isInteger(receiverId) || receiverId <= 0 || receiverId === senderId) {
      return res.status(400).json({ success: false, message: 'Người nhận lời mời không hợp lệ.' });
    }

    const pool = await getPool();

    const existing = await pool
      .request()
      .input('s', sql.Int, senderId)
      .input('r', sql.Int, receiverId)
      .query(`
        SELECT MaLoiMoi, TrangThai FROM LOIMOIKETNOI
        WHERE ((NguoiGui = @s AND NguoiNhan = @r) OR (NguoiGui = @r AND NguoiNhan = @s))
          AND TrangThai IN ('CHO_PHAN_HOI', 'DA_DONG_Y')
      `);

    if (existing.recordset.length > 0) {
      const st = existing.recordset[0].TrangThai;
      return res.status(409).json({
        success: false,
        message:
          st === 'DA_DONG_Y'
            ? 'Hai bạn đã kết nối ở ghép rồi.'
            : 'Đã có lời mời kết nối đang chờ phản hồi giữa hai bạn.',
      });
    }

    const pRes = await pool
      .request()
      .input('s', sql.Int, senderId)
      .input('r', sql.Int, receiverId)
      .query('SELECT * FROM HOSOOGHEP WHERE MaNguoiDung IN (@s, @r)');
    const pA = pRes.recordset.find((p) => p.MaNguoiDung === senderId);
    const pB = pRes.recordset.find((p) => p.MaNguoiDung === receiverId);
    let score = null;
    if (pA && pB) {
      score = calculateRoommateMatch(pA, pB).matchScore;
    }

    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const ins = await pool
      .request()
      .input('s', sql.Int, senderId)
      .input('r', sql.Int, receiverId)
      .input('msg', sql.NVarChar, loiNhan || 'Chào bạn, mình muốn kết nối để tìm phòng ở ghép cùng bạn.')
      .input('score', sql.Float, score || 0)
      .input('exp', sql.DateTime, expiresAt)
      .query(`
        INSERT INTO LOIMOIKETNOI (NguoiGui, NguoiNhan, LoiNhan, DiemTuongThich, TrangThai, NgayHetHan)
        OUTPUT INSERTED.*
        VALUES (@s, @r, @msg, @score, 'CHO_PHAN_HOI', @exp)
      `);

    await pool
      .request()
      .input('uid', sql.Int, receiverId)
      .input('tieuDe', sql.NVarChar, 'Có lời mời kết nối ở ghép mới')
      .input('noiDung', sql.NVarChar, `${req.user.HoTen} muốn kết nối ở ghép với bạn.`)
      .query(`
        INSERT INTO THONGBAO (MaNguoiDung, LoaiThongBao, TieuDe, NoiDung, DuongDan)
        VALUES (@uid, 'O_GHEP', @tieuDe, @noiDung, '/roommates')
      `);

    return res.status(201).json({
      success: true,
      invitation: ins.recordset[0],
      message: 'Đã gửi lời mời kết nối ở ghép (hiệu lực 7 ngày).',
    });
  } catch (err) {
    console.error('[Send Invitation Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa gửi được lời mời kết nối.' });
  }
});

/**
 * 5. GET /api/roommates/invitations
 * Contact details (phone/email) are ONLY revealed for ACCEPTED invitations where the peer enables ChiaSeThongTin = 1.
 */
router.get('/invitations', authenticateToken, async (req, res) => {
  try {
    const pool = await getPool();
    const uid = req.user.userId;

    // Auto-expire overdue pending invitations
    await pool.request().query(`
      UPDATE LOIMOIKETNOI
      SET TrangThai = 'HET_HAN', NgayCapNhat = GETDATE()
      WHERE TrangThai = 'CHO_PHAN_HOI' AND NgayHetHan < GETDATE()
    `);

    const receivedRes = await pool
      .request()
      .input('uid', sql.Int, uid)
      .query(`
        SELECT l.MaLoiMoi, l.NguoiGui, l.NguoiNhan, l.LoiNhan, l.DiemTuongThich,
               l.TrangThai, l.NgayHetHan AS HetHanLuc, l.NgayTao,
               u.HoTen AS TenNguoiGui, u.AnhDaiDien AS AnhNguoiGui,
               CASE WHEN l.TrangThai = 'DA_DONG_Y' AND COALESCE(h.ChiaSeThongTin, 1) = 1 THEN u.SoDienThoai ELSE NULL END AS SdtNguoiGui,
               CASE WHEN l.TrangThai = 'DA_DONG_Y' AND COALESCE(h.ChiaSeThongTin, 1) = 1 THEN u.Email ELSE NULL END AS EmailNguoiGui
        FROM LOIMOIKETNOI l
        JOIN NGUOIDUNG u ON l.NguoiGui = u.MaNguoiDung
        LEFT JOIN HOSOOGHEP h ON u.MaNguoiDung = h.MaNguoiDung
        WHERE l.NguoiNhan = @uid
        ORDER BY l.NgayTao DESC
      `);

    const sentRes = await pool
      .request()
      .input('uid', sql.Int, uid)
      .query(`
        SELECT l.MaLoiMoi, l.NguoiGui, l.NguoiNhan, l.LoiNhan, l.DiemTuongThich,
               l.TrangThai, l.NgayHetHan AS HetHanLuc, l.NgayTao,
               u.HoTen AS TenNguoiNhan, u.AnhDaiDien AS AnhNguoiNhan,
               CASE WHEN l.TrangThai = 'DA_DONG_Y' AND COALESCE(h.ChiaSeThongTin, 1) = 1 THEN u.SoDienThoai ELSE NULL END AS SdtNguoiNhan,
               CASE WHEN l.TrangThai = 'DA_DONG_Y' AND COALESCE(h.ChiaSeThongTin, 1) = 1 THEN u.Email ELSE NULL END AS EmailNguoiNhan
        FROM LOIMOIKETNOI l
        JOIN NGUOIDUNG u ON l.NguoiNhan = u.MaNguoiDung
        LEFT JOIN HOSOOGHEP h ON u.MaNguoiDung = h.MaNguoiDung
        WHERE l.NguoiGui = @uid
        ORDER BY l.NgayTao DESC
      `);

    return res.json({
      success: true,
      received: receivedRes.recordset,
      sent: sentRes.recordset,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Chưa tải được danh sách lời mời.' });
  }
});

/**
 * 6. PUT /api/roommates/invitations/:id/respond
 */
router.put('/invitations/:id/respond', authenticateToken, async (req, res) => {
  try {
    const invId = parseInt(req.params.id, 10);
    const { action } = req.body; // ACCEPT | REJECT
    if (!['ACCEPT', 'REJECT'].includes(action)) {
      return res.status(400).json({ success: false, message: 'Hành động không hợp lệ.' });
    }

    const pool = await getPool();
    const invRes = await pool
      .request()
      .input('id', sql.Int, invId)
      .query('SELECT * FROM LOIMOIKETNOI WHERE MaLoiMoi = @id');

    if (invRes.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy lời mời.' });
    }

    const inv = invRes.recordset[0];
    if (inv.NguoiNhan !== req.user.userId) {
      return res.status(403).json({ success: false, message: 'Bạn không có quyền phản hồi lời mời này.' });
    }

    if (inv.TrangThai !== 'CHO_PHAN_HOI') {
      return res.status(409).json({ success: false, message: 'Lời mời này đã được xử lý trước đó.' });
    }

    const newStatus = action === 'ACCEPT' ? 'DA_DONG_Y' : 'TU_CHOI';
    await pool
      .request()
      .input('id', sql.Int, invId)
      .input('status', sql.VarChar, newStatus)
      .query('UPDATE LOIMOIKETNOI SET TrangThai = @status, NgayCapNhat = GETDATE() WHERE MaLoiMoi = @id');

    let conversationId = null;
    if (newStatus === 'DA_DONG_Y') {
      const convRes = await pool
        .request()
        .query(`INSERT INTO CUOCTROCHUYEN (Loai, TieuDe, ThoiGianTinNhanCuoi) OUTPUT INSERTED.MaCuocTroChuyen VALUES ('HAI_NGUOI', N'Kết nối ở ghép', GETDATE())`);
      conversationId = convRes.recordset[0].MaCuocTroChuyen;

      await pool
        .request()
        .input('convId', sql.Int, conversationId)
        .input('u1', sql.Int, inv.NguoiGui)
        .input('u2', sql.Int, inv.NguoiNhan)
        .query(`
          INSERT INTO THANHVIENCUOCTROCHUYEN (MaCuocTroChuyen, MaNguoiDung)
          VALUES (@convId, @u1), (@convId, @u2)
        `);
    }

    return res.json({
      success: true,
      status: newStatus,
      conversationId,
      message:
        newStatus === 'DA_DONG_Y'
          ? 'Đã đồng ý kết nối ở ghép. Hai bạn có thể nhắn tin và xem liên hệ theo cài đặt riêng tư.'
          : 'Đã từ chối lời mời kết nối.',
    });
  } catch (err) {
    console.error('[Respond Invitation Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa xử lý được lời mời.' });
  }
});

module.exports = router;

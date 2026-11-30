const express = require('express');
const router = express.Router();
const { query } = require('../config/db');
const { authenticateJWT, optionalAuth } = require('../middleware/auth');
const { calculateRoommateMatch } = require('../utils/matchingService');

/**
 * GET /api/roommates/matches - Matchmaking algorithm
 */
router.get('/matches', optionalAuth, async (req, res) => {
  try {
    const currentUserId = req.user ? req.user.MaNguoiDung : null;

    // Get current user profile if available
    let myProfile = null;
    if (currentUserId) {
      const myRes = await query(`SELECT * FROM [dbo].[HOSOOGHEP] WHERE MaNguoiDung = @userId`, { userId: currentUserId });
      if (myRes.recordset.length > 0) {
        myProfile = myRes.recordset[0];
      }
    }

    // Default mock user profile if user has not yet created one or is guest
    if (!myProfile) {
      myProfile = {
        KhuVucMongMuon: 'Phường Minh Khai (Nhổn) hoặc Cầu Diễn',
        NganSachToiDa: 2000000,
        GioNgu: '23:30 - 07:00',
        ThoiQuenNauAn: 'THUONG_XUYEN',
        MucDoGonGang: 4,
        HutThuoc: 0,
        NuoiThuCung: 0,
        TiepKhach: 0
      };
    }

    // Query active profiles
    let sqlQuery = `
      SELECT h.*, nd.HoTen, nd.Email, nd.SoDienThoai, nd.AnhDaiDien, nd.LoaiHoSo,
             sv.TruongHoc, sv.NganhHoc, sv.NamHoc
      FROM [dbo].[HOSOOGHEP] h
      INNER JOIN [dbo].[NGUOIDUNG] nd ON h.MaNguoiDung = nd.MaNguoiDung
      LEFT JOIN [dbo].[SINHVIEN] sv ON h.MaNguoiDung = sv.MaNguoiDung
      WHERE h.TrangThaiHoatDong = 1
    `;
    const params = {};
    if (currentUserId) {
      sqlQuery += ` AND h.MaNguoiDung != @currentUserId`;
      params.currentUserId = currentUserId;
    }

    const result = await query(sqlQuery, params);
    const candidateProfiles = result.recordset;

    // Calculate match scores with explanations
    const matches = candidateProfiles.map(cand => {
      const matchResult = calculateRoommateMatch(myProfile, cand);
      return {
        ...cand,
        matchScore: matchResult.matchScore,
        isCompatible: matchResult.isCompatible,
        explanations: matchResult.explanations
      };
    }).sort((a, b) => b.matchScore - a.matchScore);

    return res.json({
      success: true,
      hasOwnProfile: Boolean(req.user && myProfile.MaHoSo),
      totalCandidates: matches.length,
      matches
    });
  } catch (err) {
    console.error('Roommate match error:', err);
    return res.status(500).json({ success: false, message: 'Lỗi ghép người ở: ' + err.message });
  }
});

/**
 * GET /api/roommates/profile/my - Get current user's roommate profile
 */
router.get('/profile/my', authenticateJWT, async (req, res) => {
  try {
    const userId = req.user.MaNguoiDung;
    const result = await query(`SELECT * FROM [dbo].[HOSOOGHEP] WHERE MaNguoiDung = @userId`, { userId });
    return res.json({
      success: true,
      profile: result.recordset[0] || null
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * POST /api/roommates/profile - Create or update roommate profile
 */
router.post('/profile', authenticateJWT, async (req, res) => {
  try {
    const userId = req.user.MaNguoiDung;
    const {
      khuVucMongMuon,
      nganSachToiDa,
      ngayChuyenDen,
      gioiThieu,
      gioNgu = '23:00 - 07:00',
      thoiQuenNauAn = 'THUONG_XUYEN',
      mucDoGonGang = 4,
      hutThuoc = 0,
      nuoiThuCung = 0,
      tiepKhach = 0,
      chiaSeThongTin = 1,
      trangThaiHoatDong = 1
    } = req.body;

    if (!khuVucMongMuon || !nganSachToiDa) {
      return res.status(400).json({ success: false, message: 'Vui lòng cung cấp khu vực mong muốn và ngân sách tối đa.' });
    }

    const existing = await query(`SELECT MaHoSo FROM [dbo].[HOSOOGHEP] WHERE MaNguoiDung = @userId`, { userId });

    if (existing.recordset.length > 0) {
      // Update
      await query(
        `UPDATE [dbo].[HOSOOGHEP]
         SET KhuVucMongMuon = @khuVucMongMuon,
             NganSachToiDa = @nganSachToiDa,
             NgayChuyenDen = @ngayChuyenDen,
             GioiThieu = @gioiThieu,
             GioNgu = @gioNgu,
             ThoiQuenNauAn = @thoiQuenNauAn,
             MucDoGonGang = @mucDoGonGang,
             HutThuoc = @hutThuoc,
             NuoiThuCung = @nuoiThuCung,
             TiepKhach = @tiepKhach,
             ChiaSeThongTin = @chiaSeThongTin,
             TrangThaiHoatDong = @trangThaiHoatDong,
             NgayCapNhat = GETDATE()
         WHERE MaNguoiDung = @userId`,
        {
          userId,
          khuVucMongMuon,
          nganSachToiDa: parseFloat(nganSachToiDa),
          ngayChuyenDen: ngayChuyenDen || null,
          gioiThieu: gioiThieu || '',
          gioNgu,
          thoiQuenNauAn,
          mucDoGonGang: parseInt(mucDoGonGang, 10),
          hutThuoc: hutThuoc ? 1 : 0,
          nuoiThuCung: nuoiThuCung ? 1 : 0,
          tiepKhach: tiepKhach ? 1 : 0,
          chiaSeThongTin: chiaSeThongTin ? 1 : 0,
          trangThaiHoatDong: trangThaiHoatDong ? 1 : 0
        }
      );
      return res.json({ success: true, message: 'Đã cập nhật hồ sơ tìm ở ghép thành công!' });
    } else {
      // Insert
      await query(
        `INSERT INTO [dbo].[HOSOOGHEP] (
          MaNguoiDung, KhuVucMongMuon, NganSachToiDa, NgayChuyenDen, GioiThieu,
          GioNgu, ThoiQuenNauAn, MucDoGonGang, HutThuoc, NuoiThuCung, TiepKhach, ChiaSeThongTin, TrangThaiHoatDong
        ) VALUES (
          @userId, @khuVucMongMuon, @nganSachToiDa, @ngayChuyenDen, @gioiThieu,
          @gioNgu, @thoiQuenNauAn, @mucDoGonGang, @hutThuoc, @nuoiThuCung, @tiepKhach, @chiaSeThongTin, @trangThaiHoatDong
        )`,
        {
          userId,
          khuVucMongMuon,
          nganSachToiDa: parseFloat(nganSachToiDa),
          ngayChuyenDen: ngayChuyenDen || null,
          gioiThieu: gioiThieu || '',
          gioNgu,
          thoiQuenNauAn,
          mucDoGonGang: parseInt(mucDoGonGang, 10),
          hutThuoc: hutThuoc ? 1 : 0,
          nuoiThuCung: nuoiThuCung ? 1 : 0,
          tiepKhach: tiepKhach ? 1 : 0,
          chiaSeThongTin: chiaSeThongTin ? 1 : 0,
          trangThaiHoatDong: trangThaiHoatDong ? 1 : 0
        }
      );
      return res.status(201).json({ success: true, message: 'Đã tạo hồ sơ tìm ở ghép thành công!' });
    }
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Lỗi lưu hồ sơ: ' + err.message });
  }
});

/**
 * POST /api/roommates/invitations - Send invitation
 */
router.post('/invitations', authenticateJWT, async (req, res) => {
  try {
    const senderId = req.user.MaNguoiDung;
    const { receiverId, loiNhan } = req.body;

    if (!receiverId || receiverId === senderId) {
      return res.status(400).json({ success: false, message: 'Người nhận lời mời không hợp lệ.' });
    }

    // Check active pending invitation
    const existing = await query(
      `SELECT MaLoiMoi FROM [dbo].[LOIMOIKETNOI]
       WHERE NguoiGui = @senderId AND NguoiNhan = @receiverId AND TrangThai = 'CHO_PHAN_HOI'`,
      { senderId, receiverId }
    );
    if (existing.recordset.length > 0) {
      return res.status(400).json({ success: false, message: 'Bạn đã gửi lời mời đến bạn này rồi và đang chờ phản hồi.' });
    }

    // Expiration: 7 days as in prompt and BTL6
    const expirationDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    // Calculate match score to save with invitation
    const myPRes = await query(`SELECT * FROM [dbo].[HOSOOGHEP] WHERE MaNguoiDung = @senderId`, { senderId });
    const theirPRes = await query(`SELECT * FROM [dbo].[HOSOOGHEP] WHERE MaNguoiDung = @receiverId`, { receiverId });

    let score = 75;
    if (myPRes.recordset.length > 0 && theirPRes.recordset.length > 0) {
      score = calculateRoommateMatch(myPRes.recordset[0], theirPRes.recordset[0]).matchScore;
    }

    await query(
      `INSERT INTO [dbo].[LOIMOIKETNOI] (NguoiGui, NguoiNhan, DiemTuongThich, LoiNhan, TrangThai, NgayHetHan)
       VALUES (@senderId, @receiverId, @score, @loiNhan, 'CHO_PHAN_HOI', @expirationDate)`,
      { senderId, receiverId, score, loiNhan: loiNhan || '', expirationDate }
    );

    // Create notification
    await query(
      `INSERT INTO [dbo].[THONGBAO] (MaNguoiDung, TieuDe, NoiDung, LoaiThongBao, DuongDan)
       VALUES (@receiverId, N'Lời mời kết nối ở ghép mới', @noiDung, 'O_GHEP', '/roommates')`,
      {
        receiverId,
        noiDung: `${req.user.HoTen} đã gửi cho bạn một lời mời kết nối ở ghép với độ tương thích ${score}%.`
      }
    );

    return res.status(201).json({ success: true, message: 'Đã gửi lời mời kết nối ở ghép thành công!' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * GET /api/roommates/invitations - My received and sent invitations
 */
router.get('/invitations', authenticateJWT, async (req, res) => {
  try {
    const userId = req.user.MaNguoiDung;

    // Received
    const receivedRes = await query(
      `SELECT l.*, nd.HoTen AS TenNguoiGui, nd.AnhDaiDien AS AnhNguoiGui, nd.Email AS EmailNguoiGui, nd.SoDienThoai AS SdtNguoiGui
       FROM [dbo].[LOIMOIKETNOI] l
       INNER JOIN [dbo].[NGUOIDUNG] nd ON l.NguoiGui = nd.MaNguoiDung
       WHERE l.NguoiNhan = @userId
       ORDER BY l.NgayTao DESC`,
      { userId }
    );

    // Sent
    const sentRes = await query(
      `SELECT l.*, nd.HoTen AS TenNguoiNhan, nd.AnhDaiDien AS AnhNguoiNhan
       FROM [dbo].[LOIMOIKETNOI] l
       INNER JOIN [dbo].[NGUOIDUNG] nd ON l.NguoiNhan = nd.MaNguoiDung
       WHERE l.NguoiGui = @userId
       ORDER BY l.NgayTao DESC`,
      { userId }
    );

    return res.json({
      success: true,
      received: receivedRes.recordset,
      sent: sentRes.recordset
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * PUT /api/roommates/invitations/:id/respond - Accept or Reject invitation
 */
router.put('/invitations/:id/respond', authenticateJWT, async (req, res) => {
  try {
    const inviteId = parseInt(req.params.id, 10);
    const { action } = req.body; // 'ACCEPT' or 'REJECT'
    const userId = req.user.MaNguoiDung;

    const newStatus = action === 'ACCEPT' ? 'DA_DONG_Y' : 'TU_CHOI';

    const updateRes = await query(
      `UPDATE [dbo].[LOIMOIKETNOI]
       SET TrangThai = @newStatus, NgayCapNhat = GETDATE()
       OUTPUT INSERTED.NguoiGui
       WHERE MaLoiMoi = @inviteId AND NguoiNhan = @userId AND TrangThai = 'CHO_PHAN_HOI'`,
      { newStatus, inviteId, userId }
    );

    if (updateRes.recordset.length === 0) {
      return res.status(400).json({ success: false, message: 'Lời mời không hợp lệ hoặc đã được phản hồi trước đó.' });
    }

    const senderId = updateRes.recordset[0].NguoiGui;

    if (action === 'ACCEPT') {
      // Create a conversation for real-time messaging between them
      const convRes = await query(
        `INSERT INTO [dbo].[CUOCTROCHUYEN] (Loai, TieuDe)
         OUTPUT INSERTED.MaCuocTroChuyen
         VALUES ('HAI_NGUOI', N'Kết nối ở ghép SafeStay')`
      );
      const convId = convRes.recordset[0].MaCuocTroChuyen;
      await query(`INSERT INTO [dbo].[THANHVIENCUOCTROCHUYEN] (MaCuocTroChuyen, MaNguoiDung) VALUES (@convId, @userId), (@convId, @senderId)`, { convId, userId, senderId });
    }

    return res.json({
      success: true,
      message: action === 'ACCEPT' ? 'Đã chấp nhận lời mời! Hai bạn giờ đây có thể nhắn tin trao đổi.' : 'Đã từ chối lời mời.'
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;

const express = require('express');
const { getPool, sql } = require('../config/db');
const { authenticateToken } = require('../middleware/auth');
const { isConversationMember } = require('../sockets/chatSocket');

const router = express.Router();

/**
 * 1. GET /api/messages/conversations
 * Returns only conversations the authenticated user belongs to.
 */
router.get('/conversations', authenticateToken, async (req, res) => {
  try {
    const pool = await getPool();
    const uid = req.user.userId;

    const result = await pool
      .request()
      .input('uid', sql.Int, uid)
      .query(`
        SELECT c.MaCuocTroChuyen, c.Loai, c.MaTinLienQuan, c.ThoiGianTinNhanCuoi AS TinNhanCuoiLuc, c.NgayTao,
               t.TieuDe AS TenPhong,
               otherMember.MaNguoiDung AS PeerId,
               otherUser.HoTen AS PeerName,
               otherUser.VaiTro AS PeerRole,
               (SELECT TOP 1 NoiDung FROM TINNHAN WHERE MaCuocTroChuyen = c.MaCuocTroChuyen ORDER BY NgayGui DESC) AS LastMessage
        FROM CUOCTROCHUYEN c
        JOIN THANHVIENCUOCTROCHUYEN selfMember
          ON c.MaCuocTroChuyen = selfMember.MaCuocTroChuyen AND selfMember.MaNguoiDung = @uid
        LEFT JOIN THANHVIENCUOCTROCHUYEN otherMember
          ON c.MaCuocTroChuyen = otherMember.MaCuocTroChuyen AND otherMember.MaNguoiDung <> @uid
        LEFT JOIN NGUOIDUNG otherUser ON otherMember.MaNguoiDung = otherUser.MaNguoiDung
        LEFT JOIN TINDANG t ON c.MaTinLienQuan = t.MaTin
        ORDER BY COALESCE(c.ThoiGianTinNhanCuoi, c.NgayTao) DESC
      `);

    return res.json({ success: true, conversations: result.recordset });
  } catch (err) {
    console.error('[Messages List Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa tải được danh sách tin nhắn.' });
  }
});

/**
 * 2. GET /api/messages/conversations/:id
 * Strictly verifies membership before returning messages (blocks IDOR).
 */
router.get('/conversations/:id', authenticateToken, async (req, res) => {
  try {
    const convId = parseInt(req.params.id, 10);
    if (!Number.isInteger(convId) || convId <= 0) {
      return res.status(400).json({ success: false, message: 'Mã hội thoại không hợp lệ.' });
    }

    const pool = await getPool();
    const allowed = await isConversationMember(pool, convId, req.user.userId);
    if (!allowed) {
      return res.status(403).json({ success: false, message: 'Bạn không có quyền xem cuộc trò chuyện này.' });
    }

    const msgRes = await pool
      .request()
      .input('convId', sql.Int, convId)
      .query(`
        SELECT m.MaTinNhan, m.MaCuocTroChuyen, m.MaNguoiGui AS NguoiGui, u.HoTen AS TenNguoiGui,
               m.NoiDung, m.HinhAnh AS TepDinhKem, m.DaDoc, m.NgayGui
        FROM TINNHAN m
        JOIN NGUOIDUNG u ON m.MaNguoiGui = u.MaNguoiDung
        WHERE m.MaCuocTroChuyen = @convId
        ORDER BY m.NgayGui ASC
      `);

    await pool
      .request()
      .input('convId', sql.Int, convId)
      .input('uid', sql.Int, req.user.userId)
      .query('UPDATE TINNHAN SET DaDoc = 1 WHERE MaCuocTroChuyen = @convId AND MaNguoiGui <> @uid AND DaDoc = 0');

    return res.json({ success: true, messages: msgRes.recordset });
  } catch (err) {
    console.error('[Messages Detail Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa tải được nội dung hội thoại.' });
  }
});

/**
 * 3. POST /api/messages/start
 * Start or find existing conversation with:
 * - A listing's landlord (via maTin), OR
 * - An accepted roommate match (via peerUserId when LOIMOIKETNOI = DA_DONG_Y).
 */
router.post('/start', authenticateToken, async (req, res) => {
  try {
    const uid = req.user.userId;
    const maTin = req.body.maTin ? parseInt(req.body.maTin, 10) : null;
    const peerUserIdInput = req.body.peerUserId ? parseInt(req.body.peerUserId, 10) : null;
    const initialMessage = req.body.initialMessage ? String(req.body.initialMessage).trim() : '';

    const pool = await getPool();
    let targetUserId = null;
    const convType = 'HAI_NGUOI';
    let convTitle = 'Trò chuyện trực tiếp';

    if (maTin && !peerUserIdInput) {
      const roomRes = await pool
        .request()
        .input('maTin', sql.Int, maTin)
        .query('SELECT MaTin, MaChutro, TieuDe, TrangThai FROM TINDANG WHERE MaTin = @maTin');
      if (roomRes.recordset.length === 0) {
        return res.status(404).json({ success: false, message: 'Tin không còn hiển thị.' });
      }
      const room = roomRes.recordset[0];
      if (room.TrangThai !== 'DA_DUYET' && room.MaChutro !== uid && req.user.VaiTro !== 'QUANTRIVIEN') {
        return res.status(404).json({ success: false, message: 'Tin không còn hiển thị.' });
      }
      targetUserId = room.MaChutro;
      convTitle = room.TieuDe.slice(0, 90);
    } else if (peerUserIdInput) {
      let permitted = req.user.VaiTro === 'QUANTRIVIEN';

      if (!permitted) {
        const rentalRelationRes = await pool
          .request()
          .input('u1', sql.Int, uid)
          .input('u2', sql.Int, peerUserIdInput)
          .query(`
            SELECT TOP 1 1 AS ok
            FROM LICHXEMPHONG l
            JOIN TINDANG t ON l.MaTin = t.MaTin
            WHERE (l.MaNguoiThue = @u1 AND t.MaChutro = @u2)
               OR (l.MaNguoiThue = @u2 AND t.MaChutro = @u1)
            UNION ALL
            SELECT TOP 1 1 AS ok
            FROM YEUCAUUUDAI y
            WHERE (y.MaNguoiThue = @u1 AND y.MaChutro = @u2)
               OR (y.MaNguoiThue = @u2 AND y.MaChutro = @u1)
            UNION ALL
            SELECT TOP 1 1 AS ok
            FROM LOIMOIKETNOI m
            WHERE m.TrangThai = 'DA_DONG_Y'
              AND ((m.NguoiGui = @u1 AND m.NguoiNhan = @u2) OR (m.NguoiGui = @u2 AND m.NguoiNhan = @u1))
          `);
        permitted = rentalRelationRes.recordset.length > 0;
      }

      if (!permitted) {
        return res.status(403).json({
          success: false,
          message: 'Chỉ có thể nhắn tin trực tiếp khi đã có lịch hẹn, yêu cầu ưu đãi hoặc kết nối ở ghép được chấp nhận.',
        });
      }

      targetUserId = peerUserIdInput;
      if (maTin) {
        const rTitle = await pool.request().input('maTin', sql.Int, maTin).query('SELECT TieuDe FROM TINDANG WHERE MaTin = @maTin');
        convTitle = rTitle.recordset[0]?.TieuDe?.slice(0, 90) || 'Trao đổi thuê phòng';
      } else {
        convTitle = req.user.VaiTro === 'QUANTRIVIEN' ? 'Hỗ trợ từ Ban quản trị' : 'Trao đổi trực tiếp';
      }
    } else {
      return res.status(400).json({ success: false, message: 'Thiếu thông tin phòng hoặc người nhận.' });
    }

    if (targetUserId === uid) {
      return res.status(400).json({ success: false, message: 'Không thể tự tạo cuộc trò chuyện với chính mình.' });
    }

    const existingRes = await pool
      .request()
      .input('u1', sql.Int, uid)
      .input('u2', sql.Int, targetUserId)
      .input('loai', sql.VarChar, convType)
      .input('maTin', sql.Int, maTin)
      .query(`
        SELECT TOP 1 c.MaCuocTroChuyen
        FROM CUOCTROCHUYEN c
        JOIN THANHVIENCUOCTROCHUYEN m1 ON c.MaCuocTroChuyen = m1.MaCuocTroChuyen AND m1.MaNguoiDung = @u1
        JOIN THANHVIENCUOCTROCHUYEN m2 ON c.MaCuocTroChuyen = m2.MaCuocTroChuyen AND m2.MaNguoiDung = @u2
        WHERE c.Loai = @loai AND (@maTin IS NULL OR c.MaTinLienQuan = @maTin)
        ORDER BY c.NgayTao DESC
      `);

    let conversationId;
    if (existingRes.recordset.length > 0) {
      conversationId = existingRes.recordset[0].MaCuocTroChuyen;
    } else {
      const insConv = await pool
        .request()
        .input('loai', sql.VarChar, convType)
        .input('tieuDe', sql.NVarChar, convTitle)
        .input('maTin', sql.Int, maTin)
        .query(`
          INSERT INTO CUOCTROCHUYEN (Loai, TieuDe, MaTinLienQuan, ThoiGianTinNhanCuoi)
          OUTPUT INSERTED.MaCuocTroChuyen
          VALUES (@loai, @tieuDe, @maTin, GETDATE())
        `);
      conversationId = insConv.recordset[0].MaCuocTroChuyen;

      await pool
        .request()
        .input('convId', sql.Int, conversationId)
        .input('u1', sql.Int, uid)
        .input('u2', sql.Int, targetUserId)
        .query(`
          INSERT INTO THANHVIENCUOCTROCHUYEN (MaCuocTroChuyen, MaNguoiDung)
          VALUES (@convId, @u1), (@convId, @u2)
        `);
    }

    if (initialMessage) {
      await pool
        .request()
        .input('convId', sql.Int, conversationId)
        .input('senderId', sql.Int, uid)
        .input('content', sql.NVarChar, initialMessage)
        .query(`
          INSERT INTO TINNHAN (MaCuocTroChuyen, MaNguoiGui, NoiDung, DaDoc)
          VALUES (@convId, @senderId, @content, 0);
          UPDATE CUOCTROCHUYEN SET TinNhanCuoi = @content, ThoiGianTinNhanCuoi = GETDATE() WHERE MaCuocTroChuyen = @convId;
        `);
    }

    return res.status(201).json({
      success: true,
      conversationId,
      message: 'Đã mở cuộc trò chuyện.',
    });
  } catch (err) {
    console.error('[Messages Start Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa mở được cuộc trò chuyện. Vui lòng thử lại.' });
  }
});

router.post('/conversations/:id/send', authenticateToken, async (req, res) => {
  try {
    const convId = parseInt(req.params.id, 10);
    const content = String(req.body.content || '').trim();
    if (!Number.isInteger(convId) || !content) {
      return res.status(400).json({ success: false, message: 'Vui lòng nhập nội dung tin nhắn.' });
    }

    const pool = await getPool();
    const allowed = await isConversationMember(pool, convId, req.user.userId);
    if (!allowed) {
      return res.status(403).json({ success: false, message: 'Bạn không có quyền gửi tin vào hội thoại này.' });
    }

    const ins = await pool
      .request()
      .input('convId', sql.Int, convId)
      .input('uid', sql.Int, req.user.userId)
      .input('content', sql.NVarChar, content)
      .query(`
        INSERT INTO TINNHAN (MaCuocTroChuyen, MaNguoiGui, NoiDung, DaDoc)
        OUTPUT INSERTED.MaTinNhan, INSERTED.NgayGui
        VALUES (@convId, @uid, @content, 0);
        UPDATE CUOCTROCHUYEN SET TinNhanCuoi = @content, ThoiGianTinNhanCuoi = GETDATE() WHERE MaCuocTroChuyen = @convId;
      `);

    const msgPayload = {
      MaTinNhan: ins.recordset[0].MaTinNhan,
      MaCuocTroChuyen: convId,
      NguoiGui: req.user.userId,
      TenNguoiGui: req.user.HoTen,
      NoiDung: content,
      DaDoc: false,
      NgayGui: ins.recordset[0].NgayGui,
    };

    const io = req.app.get('io');
    if (io) {
      io.to(`conv_${convId}`).emit('receive_message', msgPayload);
    }

    return res.status(201).json({ success: true, messageData: msgPayload });
  } catch (err) {
    console.error('[Messages Send Error]', err.message);
    return res.status(500).json({ success: false, message: 'Chưa gửi được tin nhắn.' });
  }
});

module.exports = router;

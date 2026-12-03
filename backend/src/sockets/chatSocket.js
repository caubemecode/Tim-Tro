const jwt = require('jsonwebtoken');
const { getPool, sql } = require('../config/db');
const { JWT_SECRET, loadLiveUser } = require('../middleware/auth');

async function isConversationMember(pool, conversationId, userId) {
  const res = await pool
    .request()
    .input('convId', sql.Int, conversationId)
    .input('uid', sql.Int, userId)
    .query(`
      SELECT 1 AS ok
      FROM THANHVIENCUOCTROCHUYEN
      WHERE MaCuocTroChuyen = @convId AND MaNguoiDung = @uid
    `);
  return res.recordset.length > 0;
}

/**
 * Real-time Socket.IO chat handler with strict JWT auth and membership checks.
 * Never trusts client-supplied senderId or userId.
 */
function initChatSocket(io) {
  io.use(async (socket, next) => {
    try {
      const authToken =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization || '').replace(/^Bearer\s+/i, '');

      if (!authToken) {
        return next(new Error('AUTH_REQUIRED'));
      }

      const decoded = jwt.verify(authToken, JWT_SECRET);
      const dbUser = await loadLiveUser(decoded.userId);
      if (!dbUser || dbUser.TrangThai !== 'HOAT_DONG') {
        return next(new Error('ACCOUNT_INACTIVE'));
      }

      socket.user = {
        userId: dbUser.MaNguoiDung,
        hoTen: dbUser.HoTen,
        vaiTro: dbUser.VaiTro,
      };
      return next();
    } catch {
      return next(new Error('AUTH_INVALID'));
    }
  });

  io.on('connection', (socket) => {
    const authUserId = socket.user.userId;
    socket.join(`user_${authUserId}`);

    socket.on('join_conversation', async (payload, ack) => {
      try {
        const conversationId = parseInt(
          typeof payload === 'object' ? payload?.conversationId : payload,
          10
        );
        if (!Number.isInteger(conversationId) || conversationId <= 0) {
          const err = { success: false, code: 400, message: 'Mã hội thoại không hợp lệ.' };
          if (typeof ack === 'function') ack(err);
          else socket.emit('chat_error', err);
          return;
        }

        const pool = await getPool();
        const dbUser = await loadLiveUser(authUserId);
        if (!dbUser || dbUser.TrangThai !== 'HOAT_DONG') {
          const err = { success: false, code: 403, message: 'Tài khoản đã bị khóa.' };
          if (typeof ack === 'function') ack(err);
          else socket.emit('chat_error', err);
          socket.disconnect(true);
          return;
        }

        const allowed = await isConversationMember(pool, conversationId, authUserId);
        if (!allowed) {
          const err = { success: false, code: 403, message: 'Bạn không thuộc cuộc trò chuyện này.' };
          if (typeof ack === 'function') ack(err);
          else socket.emit('chat_error', err);
          return;
        }

        socket.join(`conv_${conversationId}`);
        if (typeof ack === 'function') ack({ success: true, conversationId });
      } catch (err) {
        console.error('[Socket join_conversation Error]', err.message);
        const errObj = { success: false, code: 500, message: 'Không thể tham gia hội thoại.' };
        if (typeof ack === 'function') ack(errObj);
        else socket.emit('chat_error', errObj);
      }
    });

    socket.on('send_message', async (data, ack) => {
      try {
        const conversationId = parseInt(data?.conversationId, 10);
        const content = String(data?.content || '').trim();
        const attachmentUrl = data?.attachmentUrl ? String(data.attachmentUrl).trim() : null;

        if (!Number.isInteger(conversationId) || conversationId <= 0 || (!content && !attachmentUrl)) {
          const err = { success: false, code: 400, message: 'Nội dung tin nhắn không hợp lệ.' };
          if (typeof ack === 'function') ack(err);
          else socket.emit('chat_error', err);
          return;
        }

        const pool = await getPool();
        const dbUser = await loadLiveUser(authUserId);
        if (!dbUser || dbUser.TrangThai !== 'HOAT_DONG') {
          const err = { success: false, code: 403, message: 'Tài khoản không còn hoạt động.' };
          if (typeof ack === 'function') ack(err);
          else socket.emit('chat_error', err);
          socket.disconnect(true);
          return;
        }

        // Ignore any client-supplied senderId! Always verify membership with authUserId.
        const allowed = await isConversationMember(pool, conversationId, authUserId);
        if (!allowed) {
          const err = { success: false, code: 403, message: 'Bạn không có quyền gửi tin vào hội thoại này.' };
          if (typeof ack === 'function') ack(err);
          else socket.emit('chat_error', err);
          return;
        }

        const insertRes = await pool
          .request()
          .input('convId', sql.Int, conversationId)
          .input('senderId', sql.Int, authUserId)
          .input('content', sql.NVarChar, content)
          .input('attach', sql.NVarChar, attachmentUrl)
          .query(`
            INSERT INTO TINNHAN (MaCuocTroChuyen, MaNguoiGui, NoiDung, HinhAnh, DaDoc)
            OUTPUT INSERTED.MaTinNhan, INSERTED.NgayGui
            VALUES (@convId, @senderId, @content, @attach, 0)
          `);

        await pool
          .request()
          .input('convId', sql.Int, conversationId)
          .input('content', sql.NVarChar, content.slice(0, 480))
          .query('UPDATE CUOCTROCHUYEN SET TinNhanCuoi = @content, ThoiGianTinNhanCuoi = GETDATE() WHERE MaCuocTroChuyen = @convId');

        const msgPayload = {
          MaTinNhan: insertRes.recordset[0].MaTinNhan,
          MaCuocTroChuyen: conversationId,
          NguoiGui: authUserId,
          TenNguoiGui: dbUser.HoTen,
          NoiDung: content,
          TepDinhKem: attachmentUrl,
          NgayGui: insertRes.recordset[0].NgayGui,
          DaDoc: false,
        };

        io.to(`conv_${conversationId}`).emit('receive_message', msgPayload);
        if (typeof ack === 'function') ack({ success: true, message: msgPayload });
      } catch (err) {
        console.error('[Socket send_message Error]', err.message);
        const errObj = { success: false, code: 500, message: 'Chưa gửi được tin nhắn.' };
        if (typeof ack === 'function') ack(errObj);
        else socket.emit('chat_error', errObj);
      }
    });

    socket.on('typing', async ({ conversationId }) => {
      const convId = parseInt(conversationId, 10);
      if (!Number.isInteger(convId) || !socket.rooms.has(`conv_${convId}`)) return;
      socket.to(`conv_${convId}`).emit('user_typing', {
        conversationId: convId,
        userId: authUserId,
        userName: socket.user.hoTen,
      });
    });
  });
}

module.exports = { initChatSocket, isConversationMember };
